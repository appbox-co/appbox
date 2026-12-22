import { getApiKeyScopes, type ApiKeyScopeCatalog } from "@/api/account/account"
import { ApiError } from "@/api/client"
import {
  getOAuthConsentRequest,
  type OAuthConsentRequest
} from "@/api/oauth/oauth"
import { getPathname } from "@/i18n/routing"

type LoadedConsent =
  | { status: "expired" }
  | { status: "failed" }
  | {
      status: "ready"
      request: OAuthConsentRequest
      catalog: ApiKeyScopeCatalog | null
    }

/** Where the approval page is with the request it was opened for. */
export type ConsentState = { status: "loading" } | LoadedConsent

// The server refuses these as redirect URIs; check again before navigating.
const BLOCKED_REDIRECT_PROTOCOLS = new Set([
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "blob:",
  "about:"
])

export function safeClientRedirect(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null
  try {
    const url = new URL(value)
    return BLOCKED_REDIRECT_PROTOCOLS.has(url.protocol) ? null : value
  } catch {
    return null
  }
}

/**
 * The API gives a redirect into an installed app (a custom URL scheme) as the
 * scheme with its colon, such as `cursor:`, instead of a host.
 */
export function isAppScheme(redirectHost: string) {
  return redirectHost.endsWith(":")
}

/** No session, or a signed-out (blacklisted) one. */
export function isSignInRequired(error: unknown) {
  if (!(error instanceof ApiError)) return false
  if (error.status === 401) return true
  return (
    error.status === 403 &&
    error.message.toLowerCase().includes("malformed auth token")
  )
}

export function apiErrorDetail(error: unknown) {
  if (!(error instanceof ApiError)) return undefined
  if (error.status < 400 || error.status >= 500) return undefined
  return error.message || undefined
}

/**
 * Sends the browser to sign in and back here with the request intact. The
 * root query client would also redirect on a 401, but without `redirect`,
 * so this page loads its data with plain requests instead of React Query.
 */
export function sendToLogin(locale: string) {
  const redirect = `${window.location.pathname}${window.location.search}`
  const login = getPathname({ href: "/login", locale })
  window.location.assign(`${login}?redirect=${encodeURIComponent(redirect)}`)
}

/**
 * Loads the request and the scope catalog, which is null if only that failed.
 * Returns null when the browser is being sent to sign in.
 */
export async function loadConsent(
  requestId: string,
  locale: string
): Promise<LoadedConsent | null> {
  const [request, catalog] = await Promise.allSettled([
    getOAuthConsentRequest(requestId),
    getApiKeyScopes()
  ])

  if (request.status === "rejected") {
    if (isSignInRequired(request.reason)) {
      sendToLogin(locale)
      return null
    }
    if (request.reason instanceof ApiError && request.reason.status === 404) {
      return { status: "expired" }
    }
    return { status: "failed" }
  }

  return {
    status: "ready",
    request: request.value,
    catalog: catalog.status === "fulfilled" ? catalog.value : null
  }
}
