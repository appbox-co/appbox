/*
 * Pages with a secret in their address have to be under a root layout without
 * tracking tags. app/(no-tracking)/[locale]/layout.tsx says why.
 */
import assert from "node:assert/strict"
import { globSync } from "node:fs"
import { fileURLToPath } from "node:url"

const NO_TRACKING = /^(?:\(kumo\)\/)?\(no-tracking\)\//
/** By folder, in either design. Add a page here when its link has a secret. */
const SECRET_IN_ADDRESS = /\/(?:forgot\/verify|abusecomplainant)\//

const pages = globSync("**/page.tsx", {
  cwd: fileURLToPath(new URL("../src/app/", import.meta.url))
})

const secret = pages.filter((page) => SECRET_IN_ADDRESS.test(page))
assert.ok(secret.length > 0, "no page matches SECRET_IN_ADDRESS")
for (const page of secret) {
  assert.match(page, NO_TRACKING, `${page} loads tracking tags`)
}

console.log(`${secret.length} pages with a secret in the address: no tracking`)
