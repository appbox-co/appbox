import path from "node:path"
import { fileURLToPath } from "node:url"
import nextIntlPlugin from "next-intl/plugin"

const withNextIntl = nextIntlPlugin()
const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Without these two, next dev writes an AGENTS.md here, next to the
  // repository's own. agentUpgrade also fails an AI agent's first build after a
  // new Next.js advisory, and the pre-commit hook runs a build.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    root: path.resolve(__dirname, "../..")
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "appbox.co"
      },
      {
        protocol: "https",
        hostname: "**.appbox.co"
      },
      {
        protocol: "https",
        hostname: "www.chatwoot.com"
      }
    ]
  },
  async redirects() {
    // The Kumo pages' addresses before launch, when only admins could open them.
    const manager = ":section(appboxes|installedapps|domains|dedicated-ipv4)"
    return [
      {
        source: `/kumo/${manager}/:path*`,
        destination: "/appboxmanager/:section/:path*",
        permanent: false
      },
      {
        source: `/:locale([a-z]{2})/kumo/${manager}/:path*`,
        destination: "/:locale/appboxmanager/:section/:path*",
        permanent: false
      },
      { source: "/kumo", destination: "/", permanent: false },
      { source: "/kumo/:path+", destination: "/:path+", permanent: false },
      {
        source: "/:locale([a-z]{2})/kumo/:path*",
        destination: "/:locale/:path*",
        permanent: false
      },
      // The App Store searches on its own page. The parameters are kept.
      {
        source: "/appstore/search",
        destination: "/appstore",
        permanent: false
      },
      {
        source: "/:locale([a-z]{2})/appstore/search",
        destination: "/:locale/appstore",
        permanent: false
      }
    ]
  },
  async rewrites() {
    return [
      // Email links use /abusecomplainant/:id?token= — serve en route without changing URL (avoids redirect loop with localePrefix as-needed)
      {
        source: "/abusecomplainant/:id",
        destination: "/en/abusecomplainant/:id"
      },
      { source: "/reddit/order", destination: "/en/reddit/order" },
      // Dashboard routes are authored under /[locale], while default-locale URLs stay unprefixed.
      { source: "/dashboard/:path*", destination: "/en/dashboard/:path*" },
      {
        source: "/appboxmanager/:path*",
        destination: "/en/appboxmanager/:path*"
      },
      { source: "/account/:path*", destination: "/en/account/:path*" },
      { source: "/appstore/:path*", destination: "/en/appstore/:path*" },
      { source: "/login", destination: "/en/login" },
      // OAuth consent and error pages; /oauth/authorize itself is on api.appbox.co.
      { source: "/oauth/:path*", destination: "/en/oauth/:path*" },
      { source: "/forgot/:path*", destination: "/en/forgot/:path*" },
      // First-party path for the Google tag loader, which every page loads. A
      // Cloudflare snippet served it until www.appbox.co moved off Cloudflare's
      // proxy. The tag ID must match gtag("config") in site-tags.tsx.
      {
        source: "/b5tg",
        destination: "https://www.googletagmanager.com/gtag/js?id=GT-T53F3CT6"
      }
    ]
  }
}

export default withNextIntl(nextConfig)
