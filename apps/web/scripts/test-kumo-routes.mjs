/*
 * Which addresses the Kumo design serves, which stay with the older design,
 * where old links lead, and where signing in lands.
 */
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { runInNewContext } from "node:vm"
import { build } from "esbuild"
import nextConfig from "../next.config.mjs"

// next/server finds this when it loads; the server sets it itself.
globalThis.AsyncLocalStorage ??= (
  await import("node:async_hooks")
).AsyncLocalStorage

const require = createRequire(import.meta.url)
const { NextRequest } = require("next/server")
const {
  getRedirectUrl,
  getRewrittenUrl,
  unstable_doesMiddlewareMatch,
  unstable_getResponseFromNextConfig
} = require("next/experimental/testing/server")

const ORIGIN = "https://www.appbox.co"

const { outputFiles } = await build({
  stdin: {
    contents: `
      export { proxy, config } from "./src/proxy"
      export { REQUESTED_PATH_HEADER, returnTo } from "./src/lib/auth/requested-path"
      export { signInDestination } from "./src/app/(kumo)/[locale]/kumo/_components/auth/auth-actions"
      export { localiseDestination } from "./src/app/(kumo)/[locale]/kumo/_components/auth/localise-destination"
    `,
    resolveDir: fileURLToPath(new URL("../", import.meta.url))
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
  jsx: "automatic",
  external: ["next/server"],
  tsconfig: fileURLToPath(new URL("../tsconfig.json", import.meta.url))
})
const bundle = { exports: {} }
runInNewContext(outputFiles[0].text, {
  ...globalThis,
  module: bundle,
  exports: bundle.exports,
  require,
  process,
  console,
  URL,
  URLSearchParams,
  Headers,
  Request,
  Response,
  TextEncoder,
  TextDecoder,
  AbortController,
  setTimeout,
  clearTimeout
})
const {
  proxy,
  config,
  REQUESTED_PATH_HEADER,
  returnTo,
  signInDestination,
  localiseDestination
} = bundle.exports

/** proxy.ts's answer for a path, or null for one it doesn't run on. */
function visit(path, { signedIn = false } = {}) {
  const url = `${ORIGIN}${path}`
  if (!unstable_doesMiddlewareMatch({ config, nextConfig, url })) return null
  const headers = signedIn ? { cookie: "authorization_token=test" } : {}
  return proxy(new NextRequest(url, { headers }))
}

const pathOf = (url) => url && url.replace(ORIGIN, "")

// Served by Kumo, at the public address.
for (const path of [
  "/",
  "/login",
  "/forgot",
  "/forgot/emailsent",
  "/forgot/verify/abc",
  "/apps",
  "/apps/Plex",
  "/apps/Uptime%20Kuma",
  "/alternativesto",
  "/alternativesto/dropbox",
  "/blog",
  "/blog/introducing-n8n-on-appbox",
  "/docs",
  "/docs/apps/plex",
  "/policies",
  "/policies/privacy-policy",
  "/oauth/consent",
  "/oauth/error",
  "/abusecomplainant/5",
  "/reddit"
]) {
  const inside = path === "/" ? "" : path
  assert.equal(
    pathOf(getRewrittenUrl(visit(path))),
    `/en/kumo${inside}`,
    `${path} is Kumo's`
  )
  assert.equal(
    pathOf(getRewrittenUrl(visit(`/de${inside}`))),
    `/de/kumo${inside}`,
    `/de${inside} is Kumo's`
  )
}
for (const path of [
  "/dashboard",
  "/appstore",
  "/appstore/app/5",
  "/appboxmanager/appboxes",
  "/appboxmanager/installedapps/9",
  "/account/profile"
]) {
  assert.equal(
    pathOf(getRewrittenUrl(visit(path, { signedIn: true }))),
    `/en/kumo${path}`,
    `${path} is Kumo's`
  )
}

// The admin area is still the older design's; the rest aren't pages.
for (const path of [
  "/blog/og/introducing-n8n-on-appbox",
  "/de/blog/og/introducing-n8n-on-appbox",
  "/reddit/order?pid=83",
  "/admin",
  "/feed/blog/en/rss"
]) {
  const response = visit(path, { signedIn: true })
  const target = response && pathOf(getRewrittenUrl(response))
  assert.ok(!target?.includes("/kumo"), `${path} stays as it was: ${target}`)
}

// The addresses the Kumo pages had before launch, and the older search page.
for (const [from, to] of [
  ["/kumo", "/"],
  ["/kumo/dashboard", "/dashboard"],
  ["/kumo/apps/Plex", "/apps/Plex"],
  ["/kumo/installedapps/5", "/appboxmanager/installedapps/5"],
  ["/kumo/appboxes", "/appboxmanager/appboxes"],
  ["/kumo/domains", "/appboxmanager/domains"],
  ["/kumo/dedicated-ipv4", "/appboxmanager/dedicated-ipv4"],
  ["/appstore/search?q=plex&sort=newest", "/appstore?q=plex&sort=newest"],
  ["/de/appstore/search?category=5", "/de/appstore?category=5"],
  ["/de/kumo", "/de"],
  ["/de/kumo/blog/a-post", "/de/blog/a-post"],
  ["/de/kumo/installedapps/5", "/de/appboxmanager/installedapps/5"]
]) {
  const response = await unstable_getResponseFromNextConfig({
    url: `${ORIGIN}${from}`,
    nextConfig
  })
  assert.equal(pathOf(getRedirectUrl(response)), to, `${from} leads to ${to}`)
}

// Without a session, a signed-in page asks for one and remembers itself.
assert.equal(
  pathOf(getRedirectUrl(visit("/appboxmanager/installedapps/9?tab=ports"))),
  "/login?redirect=%2Fappboxmanager%2Finstalledapps%2F9%3Ftab%3Dports"
)
assert.equal(
  pathOf(getRedirectUrl(visit("/de/account/profile"))),
  "/de/login?redirect=%2Fde%2Faccount%2Fprofile"
)

// With a session the API may still refuse, the page is told what was asked for.
const asked = "/appboxmanager/installedapps/9?tab=ports"
assert.equal(
  visit(asked, { signedIn: true }).headers.get(
    `x-middleware-request-${REQUESTED_PATH_HEADER}`
  ),
  asked
)
assert.equal(
  returnTo(asked),
  "?redirect=%2Fappboxmanager%2Finstalledapps%2F9%3Ftab%3Dports"
)
assert.equal(returnTo(null), "")

// Signing in lands on that page, in the reader's language, and nowhere else.
const land = (redirect, locale = "en") =>
  localiseDestination(signInDestination(redirect, "/dashboard"), locale)

assert.equal(land(null), "/dashboard")
assert.equal(land(null, "de"), "/de/dashboard")
assert.equal(land(asked), asked)
assert.equal(land("/de/account/profile", "de"), "/de/account/profile")
assert.equal(land("/account/profile", "de"), "/de/account/profile")
assert.equal(
  land("/oauth/consent?request=abc&scope=a%20b"),
  "/oauth/consent?request=abc&scope=a%20b"
)
assert.equal(
  land("/oauth/consent?request=abc", "de"),
  "/de/oauth/consent?request=abc"
)
for (const unsafe of [
  "https://example.com/",
  "//example.com",
  "/\\example.com",
  "javascript:alert(1)"
]) {
  assert.equal(land(unsafe), "/dashboard", `${unsafe} is not followed`)
}
for (const signIn of ["/login", "/de/login", "/login?redirect=%2Flogin"]) {
  assert.equal(land(signIn), "/dashboard", `${signIn} would ask again`)
}

console.log("Kumo addresses, old links and sign-in destinations: checks passed")
