import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"

const require = createRequire(import.meta.url)
const webRoot = fileURLToPath(new URL("../", import.meta.url))
const folder = await mkdtemp(path.join(tmpdir(), "passkey-sign-in-test-"))

/** Every request the page sends, in order, answered from `answers`. */
let requests
let answers
globalThis.fetch = async (url) => {
  const { pathname, search } = new URL(url, "https://www.appbox.test")
  requests.push(pathname.replace(/^\/v1\//, "") + search)
  const { status, body } = answers.shift()
  return Response.json(body, { status })
}
globalThis.PublicKeyCredential = {
  parseRequestOptionsFromJSON: (options) => options
}
Object.defineProperty(globalThis, "navigator", {
  value: {
    credentials: { get: async () => ({ toJSON: () => ({ id: "passkey" }) }) }
  }
})

const OPTIONS = "users/authenticate/passkey/options"
const VERIFY = "users/authenticate/passkey"
const CLEAR = "/api/auth/logout?local=1"

const challenge = { status: 200, body: { options: {}, challenge_token: "c" } }
const accepted = { status: 200, body: { AuthToken: "token" } }
const cleared = { status: 200, body: { success: true } }
const refused = (status, message) => ({ status, body: { error: { message } } })
const ended = refused(403, "Malformed Auth Token: Token blacklisted")

try {
  const outfile = path.join(folder, "auth-actions.cjs")
  await build({
    entryPoints: [
      path.join(
        webRoot,
        "src/app/(kumo)/[locale]/kumo/_components/auth/auth-actions.ts"
      )
    ],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    tsconfig: path.join(webRoot, "tsconfig.json")
  })
  const { signInActions } = require(outfile)
  const { signInWithPasskey, passkeyAutofill } = signInActions("en")

  async function run(replies, action = signInWithPasskey) {
    requests = []
    answers = replies
    const result = await action(new AbortController().signal)
    assert.equal(answers.length, 0, "every expected request was sent")
    return { result, requests }
  }

  // No old session: nothing extra is sent.
  assert.deepEqual(await run([challenge, accepted]), {
    result: { kind: "signed-in" },
    requests: [OPTIONS, VERIFY]
  })

  // An ended or unreadable session is cleared, and the request sent again.
  for (const old of [ended, refused(401, "Malformed Auth Token")]) {
    for (const action of [signInWithPasskey, passkeyAutofill]) {
      assert.deepEqual(await run([old, cleared, challenge, accepted], action), {
        result: { kind: "signed-in" },
        requests: [OPTIONS, CLEAR, OPTIONS, VERIFY]
      })
    }
  }

  // The session can also end while the passkey prompt is open.
  assert.deepEqual(await run([challenge, ended, cleared, accepted]), {
    result: { kind: "signed-in" },
    requests: [OPTIONS, VERIFY, CLEAR, VERIFY]
  })

  // It is sent again only once.
  assert.deepEqual(await run([ended, cleared, ended]), {
    result: {
      kind: "error",
      message: "Malformed Auth Token: Token blacklisted"
    },
    requests: [OPTIONS, CLEAR, OPTIONS]
  })

  // Any other refusal is shown, and leaves the session alone.
  assert.deepEqual(
    await run([challenge, refused(401, "Passkey sign-in failed.")]),
    {
      result: { kind: "error", message: "Passkey sign-in failed." },
      requests: [OPTIONS, VERIFY]
    }
  )

  console.log("Passkey sign-in recovers from an ended session.")
} finally {
  await rm(folder, { recursive: true, force: true })
}
