import type { NextRequest } from "next/server"

/**
 * The website's own session. Only this host gets the cookie, and its token only
 * works for what the website's server asks the API (see
 * @/api/account/web-session). The API has a session cookie of its own.
 */
const WEB_SESSION_COOKIE = "__Host-appbox_web"

/**
 * The session cookie for all of appbox.co, customers' servers included. Older
 * versions of the website use it. Browsers that still have it swap it for the
 * website's own when they open the dashboard.
 */
const WIDE_SESSION_COOKIE = "authorization_token"

const IS_PRODUCTION = process.env.NODE_ENV === "production"
const COOKIE_DOMAIN =
  process.env.COOKIE_DOMAIN || (IS_PRODUCTION ? ".appbox.co" : undefined)
const COOKIE_SECURE = process.env.COOKIE_SECURE
  ? process.env.COOKIE_SECURE === "true"
  : IS_PRODUCTION

interface CookieReader {
  get: (name: string) => { value: string } | undefined
}

/** The session token this request came with. The API tells the two kinds apart. */
export function sessionToken(cookies: CookieReader): string | undefined {
  return (
    cookies.get(WEB_SESSION_COOKIE)?.value ||
    cookies.get(WIDE_SESSION_COOKIE)?.value
  )
}

/** Whether this browser only has the cookie for all of appbox.co. */
export function hasOnlyWideSession(cookies: CookieReader): boolean {
  return (
    !cookies.get(WEB_SESSION_COOKIE)?.value &&
    !!cookies.get(WIDE_SESSION_COOKIE)?.value
  )
}

/** Whether the cookie for all of appbox.co is still there beside our own. */
export function hasLeftoverWideSession(cookies: CookieReader): boolean {
  return (
    !!cookies.get(WEB_SESSION_COOKIE)?.value &&
    !!cookies.get(WIDE_SESSION_COOKIE)?.value
  )
}

/** Stores the website's own session, or clears it with an empty token. */
export function setWebSession(
  headers: Headers,
  token: string,
  maxAge: number
): void {
  headers.append(
    "Set-Cookie",
    `${WEB_SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`
  )
}

function normalizedCookieDomainsFromConfig(): (string | undefined)[] {
  const values = new Set<string | undefined>([undefined])
  if (COOKIE_DOMAIN) {
    values.add(COOKIE_DOMAIN)
    values.add(COOKIE_DOMAIN.replace(/^\./, ""))
  }
  return [...values]
}

function normalizedCookieDomainsForHost(host: string): (string | undefined)[] {
  const values = new Set<string | undefined>(
    normalizedCookieDomainsFromConfig()
  )
  const hostname = host.split(":")[0]?.toLowerCase() ?? ""

  if (!hostname || !hostname.includes(".") || hostname === "localhost") {
    return [...values]
  }

  const labels = hostname.split(".").filter(Boolean)
  if (labels.length >= 2) {
    const apex = labels.slice(-2).join(".")
    values.add(apex)
    values.add(`.${apex}`)
  }

  return [...values]
}

function serializeExpiredCookie(
  domain: string | undefined,
  sameSite: "lax" | "strict",
  secure: boolean
): string {
  const parts = [
    `${WIDE_SESSION_COOKIE}=`,
    "Path=/",
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    `SameSite=${sameSite === "lax" ? "Lax" : "Strict"}`
  ]
  if (domain) parts.push(`Domain=${domain}`)
  if (secure) parts.push("Secure")
  return parts.join("; ")
}

/** Clears the cookie for all of appbox.co, whichever way it was set. */
export function clearWideSession(headers: Headers, request: NextRequest): void {
  const secure = COOKIE_SECURE || request.nextUrl.protocol === "https:"
  // NextResponse.cookies.set() uses cookie name as a Map key, so repeated
  // calls for the same name silently overwrite previous entries — only the
  // LAST call would produce a Set-Cookie header.  Use headers.append()
  // directly so every domain × sameSite combination gets its own header.
  for (const domain of normalizedCookieDomainsForHost(
    request.headers.get("host") ?? ""
  )) {
    for (const sameSite of ["lax", "strict"] as const) {
      headers.append(
        "Set-Cookie",
        serializeExpiredCookie(domain, sameSite, secure)
      )
    }
  }
}
