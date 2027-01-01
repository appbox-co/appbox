import assert from "node:assert/strict"
import { mkdir, rm } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { NextRequest } from "next/server.js"
import { build } from "esbuild"

/*
 * The session cookies: which token the website's server uses, how it gets and
 * loses its own, and that servers get a token and never a cookie.
 */

const webRoot = new URL("../", import.meta.url).pathname
const outputDir = new URL("../.tmp-tests/", import.meta.url)
const outputFile = new URL("./web-session.mjs", outputDir)
await rm(outputDir, { force: true, recursive: true })
await mkdir(outputDir, { recursive: true })

const ORIGIN = "https://www.appbox.co"
process.env.NEXT_PUBLIC_APP_URL = ORIGIN
process.env.NEXT_PUBLIC_API_URL = "https://api.test/v1"
process.env.COOKIE_DOMAIN = ".appbox.co"

await build({
  stdin: {
    contents: `
      export { POST as keepSession } from "./src/app/api/auth/session/route"
      export { POST as logout } from "./src/app/api/auth/logout/route"
      export * from "./src/lib/auth/session-cookie"
      export * from "./src/api/client"
      export { endSession, startWebSession } from "./src/api/account/web-session"
      export { postReauth } from "./src/api/account/reauth"
      export { proxy } from "./src/proxy"
      export { getDownloadUrl } from "./src/api/files/files"
    `,
    resolveDir: webRoot
  },
  outfile: outputFile.pathname,
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["next/*"],
  alias: { "next/server": "next/server.js", "next/headers": "next/headers.js" },
  tsconfig: new URL("../tsconfig.json", import.meta.url).pathname
})
const app = await import(pathToFileURL(outputFile.pathname))

const jar = (cookies) => ({
  get: (name) => (name in cookies ? { value: cookies[name] } : undefined)
})
const post = (path, { body, headers, cookie } = {}) =>
  new NextRequest(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  })

/** Answers fetch() from `replies` by "METHOD url", and records the calls. */
function network(replies) {
  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    const key = `${init.method ?? "GET"} ${url}`
    calls.push({ key, ...init })
    const reply = replies[key]
    assert.ok(reply, `unexpected request: ${key}`)
    const [status, body] = Array.isArray(reply) ? reply : reply()
    return Response.json(body, { status })
  }
  return calls
}

try {
  const own = "__Host-appbox_web"

  // Its own cookie comes first, so a cookie that another appbox.co host sets
  // for the whole domain can't replace it.
  assert.equal(
    app.sessionToken(jar({ [own]: "a.b.c", authorization_token: "x.y.z" })),
    "a.b.c"
  )
  assert.equal(app.sessionToken(jar({ authorization_token: "x.y.z" })), "x.y.z")
  assert.equal(app.sessionToken(jar({})), undefined)
  assert.equal(app.hasOnlyWideSession(jar({ authorization_token: "x" })), true)
  assert.equal(app.hasOnlyWideSession(jar({ [own]: "a" })), false)
  assert.equal(app.hasOnlyWideSession(jar({})), false)

  // Keeping a session.
  const session = { token: "a.b-_.c", expires_in: 3600 }
  const kept = await app.keepSession(
    post("/api/auth/session", { body: session })
  )
  const cookies = kept.headers.getSetCookie()
  assert.equal(kept.status, 200)
  assert.equal(
    cookies[0],
    `${own}=a.b-_.c; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Strict`
  )
  assert.ok(
    cookies.some((c) =>
      /^authorization_token=;.*Max-Age=0.*Domain=\.appbox\.co/.test(c)
    ),
    "the cookie for all of appbox.co is cleared"
  )
  for (const headers of [
    { origin: "https://server.appbox.co" },
    { origin: "https://www.appbox.co:8443" },
    { "sec-fetch-site": "cross-site" }
  ]) {
    const refused = await app.keepSession(
      post("/api/auth/session", { body: session, headers })
    )
    assert.equal(refused.status, 403, JSON.stringify(headers))
    assert.deepEqual(refused.headers.getSetCookie(), [])
  }
  for (const body of [
    undefined,
    {},
    { ...session, token: "a.b.c; Domain=.appbox.co" },
    { ...session, expires_in: 0 }
  ]) {
    const refused = await app.keepSession(post("/api/auth/session", { body }))
    assert.equal(refused.status, 400, JSON.stringify(body))
    assert.deepEqual(refused.headers.getSetCookie(), [])
  }

  // A page visit clears a leftover old cookie, and never the only one there is.
  const wide = "authorization_token=a.b.c"
  for (const [cookie, clears] of [
    [`${own}=a.b.c; ${wide}`, true],
    [`${own}=a.b.c`, false],
    [wide, false]
  ]) {
    for (const path of ["/dashboard", "/appboxmanager/installedapps/9"]) {
      const page = app.proxy(
        new NextRequest(`${ORIGIN}${path}`, { headers: { cookie } })
      )
      assert.equal(page.headers.get("location"), null, `${path} ${cookie}`)
      assert.equal(
        page.headers
          .getSetCookie()
          .some((c) => /^authorization_token=;.*Domain=\.appbox\.co/.test(c)),
        clears,
        `${path} ${cookie}`
      )
    }
  }

  // Signing out with the website's own session.
  let calls = network({ "DELETE https://api.test/v1/users/signout": [200, {}] })
  const out = await app.logout(
    post("/api/auth/logout", { cookie: `${own}=a.b.c` })
  )
  assert.equal(calls[0].headers.Cookie, "authorization_token=a.b.c")
  assert.match(
    out.headers.getSetCookie()[0],
    /^__Host-appbox_web=; .*Max-Age=0/
  )
  calls = network({})
  await app.logout(post("/api/auth/logout?local=1", { cookie: `${own}=a.b.c` }))
  assert.equal(calls.length, 0, "a local sign-out doesn't end the session")

  // Servers get a token, shared between requests, and no cookie.
  let issued = 0
  const replies = {
    "POST https://api.test/v1/users/session/server": () => [
      200,
      { token: `t${++issued}`, expires_in: 1800 }
    ],
    "GET https://s1.appbox.co/v1/ports": [200, { ok: true }],
    "GET https://fileexplorer.s1.appbox.co/v1/files/1": [200, { ok: true }]
  }
  calls = network(replies)
  await Promise.all([
    app.serverApiGet("s1", "ports"),
    app.serverApiGet("s1", "files/1")
  ])
  assert.equal(issued, 1)
  assert.equal(calls[0].body, JSON.stringify({ server: "s1" }))
  const toServer = calls.filter((c) => c.key.includes("s1.appbox.co"))
  assert.equal(toServer.length, 2)
  for (const call of toServer) {
    assert.equal(call.credentials, "omit")
    assert.equal(call.headers.Authorization, "Bearer t1")
  }

  // Halfway through its life it is renewed.
  const now = Date.now
  Date.now = () => now() + 901_000
  assert.equal(await app.getServerToken("s1"), "t2")
  Date.now = now

  // A download is a plain link. The file explorer reads this parameter.
  const link = new URL(await app.getDownloadUrl("s1", 2, "L2E="))
  assert.equal(link.host, "fileexplorer.s1.appbox.co")
  assert.match(link.searchParams.get("authorization_token"), /^t\d+$/)

  // A server that refuses the token gets one new one, and only one.
  let refusals = 0
  const refuse = (times) => () =>
    refusals++ < times ? [401, { error: "no" }] : [200, { ok: true }]
  network({ ...replies, "GET https://s1.appbox.co/v1/ports": refuse(1) })
  assert.deepEqual(await app.serverApiGet("s1", "ports"), { ok: true })
  refusals = 0
  network({ ...replies, "GET https://s1.appbox.co/v1/ports": refuse(9) })
  // It isn't a 401 then: that would sign the user out of everything.
  await assert.rejects(app.serverApiGet("s1", "ports"), { status: 502 })
  assert.equal(refusals, 2)

  // When the session has ended it is a 401, from the API.
  refusals = 0
  network({
    "GET https://s1.appbox.co/v1/ports": refuse(9),
    "POST https://api.test/v1/users/session/server": [401, {}]
  })
  await assert.rejects(app.serverApiGet("s1", "ports"), { status: 401 })
  assert.equal(refusals, 1)
  network(replies)
  await app.getServerToken("s1")

  // When the API refuses a token, the next call asks again.
  network({ "POST https://api.test/v1/users/session/server": [403, {}] })
  await assert.rejects(app.getServerToken("s2"), { status: 403 })
  network(replies)
  assert.match(await app.getServerToken("s2"), /^t\d+$/)

  // Confirming the password signs in to the account that is signed in, at the
  // API, and then renews the website's own session.
  calls = network({
    "GET https://api.test/v1/users/validate_token": [200, { email: "a@b.c" }],
    "POST https://api.test/v1/users/authenticate/username": [200, { id: 1 }],
    "POST https://api.test/v1/users/session/web": [200, session],
    "POST /api/auth/session": [200, {}]
  })
  assert.deepEqual(await app.postReauth({ password: "pw" }), { ok: true })
  assert.equal(JSON.parse(calls[1].body).email, "a@b.c")
  assert.deepEqual(JSON.parse(calls.at(-1).body), session)

  // Signing out reaches the API first, which alone can clear its cookie.
  calls = network({
    "DELETE https://api.test/v1/users/signout": [200, {}],
    "POST /api/auth/logout?local=1": [200, {}]
  })
  await app.endSession()
  assert.equal(calls.length, 2)
  assert.match(calls[0].key, /^DELETE/)

  console.log("web session tests passed")
} finally {
  await rm(outputDir, { force: true, recursive: true })
}
