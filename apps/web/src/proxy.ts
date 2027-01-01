import createMiddleware from "next-intl/middleware"
import { NextRequest, NextResponse } from "next/server"
import { routing } from "@/i18n/routing-config"
import { REQUESTED_PATH_HEADER } from "@/lib/auth/requested-path"
import {
  clearWideSession,
  hasLeftoverWideSession,
  sessionToken
} from "@/lib/auth/session-cookie"

const intlMiddleware = createMiddleware(routing)

// Dashboard routes that require authentication
const protectedPatterns = [
  "/dashboard",
  "/appboxmanager",
  "/account",
  "/appstore"
]

function withoutLocale(pathname: string): string {
  const locales = routing.locales as readonly string[]
  let path = pathname
  for (const locale of locales) {
    if (path.startsWith(`/${locale}/`)) {
      path = path.slice(locale.length + 1)
      break
    }
    if (path === `/${locale}`) {
      path = "/"
      break
    }
  }
  return path
}

function isProtectedRoute(pathname: string): boolean {
  const path = withoutLocale(pathname)

  return protectedPatterns.some(
    (pattern) => path.startsWith(pattern) || path === pattern
  )
}

function getLocaleFromPath(pathname: string): string | null {
  const locales = routing.locales as readonly string[]
  for (const locale of locales) {
    if (pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`) {
      return locale
    }
  }
  return null
}

/**
 * The pages served from app/(kumo), by their public path. The rest are in
 * app/[locale]: the admin area, still in the older design, and what isn't a
 * page (the feeds, /reddit/order and the blog posts' share images).
 */
const KUMO_PAGES =
  /^\/(?:$|(?:login|dashboard|appstore|reddit)$|(?:forgot|apps|alternativesto|blog(?!\/og\/)|docs|policies|oauth|abusecomplainant)(?:\/|$)|(?:appstore\/app|appboxmanager|account)\/)/

/**
 * next-intl's response, pointed at the Kumo page for this path. It keeps the
 * headers next-intl set: the locale, its cookie and the hreflang links.
 */
function serveKumo(request: NextRequest, response: NextResponse) {
  const { pathname } = request.nextUrl
  const locale = getLocaleFromPath(pathname) ?? routing.defaultLocale
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}/kumo${withoutLocale(pathname)}`

  const { headers } = response
  headers.delete("x-middleware-next")
  return NextResponse.rewrite(url, { headers })
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = sessionToken(request.cookies)

  // Check if this is a protected route
  if (isProtectedRoute(pathname)) {
    if (!token) {
      const locale = getLocaleFromPath(pathname)
      const loginPath = locale ? `/${locale}/login` : "/login"
      const url = request.nextUrl.clone()
      const redirectTarget = `${pathname}${request.nextUrl.search}`

      url.pathname = loginPath
      url.search = ""
      url.searchParams.set("redirect", redirectTarget)
      return NextResponse.redirect(url)
    }
  }

  // The API can still refuse the token. The page then sends the person to sign
  // in, and needs to know where they were going.
  request.headers.set(
    REQUESTED_PATH_HEADER,
    `${pathname}${request.nextUrl.search}`
  )

  // Run the intl middleware for all requests
  const response = intlMiddleware(request)
  const redirects = response.headers.has("location")
  const answer =
    !redirects && KUMO_PAGES.test(withoutLocale(pathname))
      ? serveKumo(request, response)
      : response

  // An answer from the API that was already on its way when the browser swapped
  // its cookies can bring the old one back.
  if (hasLeftoverWideSession(request.cookies)) {
    clearWideSession(answer.headers, request)
  }
  return answer
}

export const config = {
  matcher: [
    // Match all paths except:
    // 1. API routes
    // 2. Next.js internals
    // 3. Static files with extensions
    // 4. /b5tg, the Google tag loader (rewritten in next.config.mjs)
    "/((?!api/|_next/|_proxy/|_vercel|authors|blog-images|blog-og|docs-images|fonts|_static|b5tg$|[^/]+\\.[^/]+$).*)",
    // Documentation, blog, and feed routes
    "/([\\w-]+)?/(docs|blog|feed)/(.+)",
    // Locale routes
    "/(en|de)/:path*",
    // Root path
    "/"
  ]
}
