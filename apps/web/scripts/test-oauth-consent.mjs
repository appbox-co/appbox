import assert from "node:assert/strict"
import { mkdir, rm } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { build } from "esbuild"

// What the approval page does with the API's answers: where it may send the
// browser, and which refusals mean the visitor has to sign in.
const outputDir = new URL("../.tmp-tests/", import.meta.url)
const outputFile = new URL("./oauth-consent.mjs", outputDir)

await rm(outputDir, { force: true, recursive: true })
await mkdir(outputDir, { recursive: true })

await build({
  stdin: {
    contents: `
      export * from "@/lib/auth/oauth-consent"
      export { ApiError } from "@/api/client"
    `,
    resolveDir: new URL("..", import.meta.url).pathname
  },
  outfile: outputFile.pathname,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node23",
  jsx: "automatic",
  tsconfig: new URL("../tsconfig.json", import.meta.url).pathname,
  // Its links need Next.js, and nothing here follows one.
  plugins: [
    {
      name: "no-routing",
      setup(build) {
        build.onResolve({ filter: /^@\/i18n\/routing$/ }, () => ({
          path: "routing",
          namespace: "no-routing"
        }))
        build.onLoad({ filter: /.*/, namespace: "no-routing" }, () => ({
          contents: "export const getPathname = ({ href }) => href"
        }))
      }
    }
  ]
})

const { ApiError, isSignInRequired, safeClientRedirect } = await import(
  pathToFileURL(outputFile.pathname)
)

try {
  for (const address of [
    "https://deploy.example.com/callback?code=abc",
    "http://localhost:4999/callback?error=access_denied",
    "cursor://anysphere/callback?code=abc"
  ]) {
    assert.equal(safeClientRedirect(address), address)
  }
  for (const address of [
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    " javascript:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,x",
    "vbscript:x",
    "file:///etc/passwd",
    "blob:https://example.com/1",
    "about:blank",
    "/dashboard",
    "",
    undefined
  ]) {
    assert.equal(safeClientRedirect(address), null, String(address))
  }

  assert.equal(isSignInRequired(new ApiError(401, "", "Unauthorized")), true)
  assert.equal(
    isSignInRequired(new ApiError(403, "", "Malformed auth token")),
    true
  )
  // Signed in, but not lately: the page asks for the password instead.
  assert.equal(
    isSignInRequired(
      new ApiError(403, "", "Recent authentication is required")
    ),
    false
  )
  assert.equal(isSignInRequired(new ApiError(500, "", "")), false)
  assert.equal(isSignInRequired(new Error("offline")), false)
} finally {
  await rm(outputDir, { force: true, recursive: true })
}
