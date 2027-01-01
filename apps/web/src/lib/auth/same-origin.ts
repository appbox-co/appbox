import type { NextRequest } from "next/server"

// A proxy that fetches this deployment under another host name makes
// request.nextUrl.origin differ from the browser's, so the origin of
// NEXT_PUBLIC_APP_URL (https://www.appbox.co in production) is accepted too.
function allowedOrigins(request: NextRequest): Set<string> {
  const origins = new Set<string>([request.nextUrl.origin])
  try {
    origins.add(new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").origin)
  } catch {
    // Unset or invalid: only the deployment's own origin is accepted.
  }
  return origins
}

/** Whether one of our own pages sent this request. */
export function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin")
  const referer = request.headers.get("referer")
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase()
  const allowed = allowedOrigins(request)

  if (secFetchSite === "cross-site") {
    return false
  }

  if (origin) {
    try {
      return allowed.has(new URL(origin).origin)
    } catch {
      return false
    }
  }

  if (referer) {
    try {
      return allowed.has(new URL(referer).origin)
    } catch {
      return false
    }
  }

  return secFetchSite === "same-origin"
}
