import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import vm from "node:vm"
import ts from "typescript"

// Runs the ⌘K search's rules (what matches, and in which order it is listed)
// on plain data.
const file = new URL(
  "../src/app/(kumo)/[locale]/kumo/_components/search-logic.ts",
  import.meta.url
)
const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022
  }
})
const sandbox = { module: { exports: {} } }
sandbox.exports = sandbox.module.exports
vm.runInNewContext(outputText, sandbox)
const { searchIn } = sandbox.module.exports

const app = (title, domain, note) => ({
  id: `${title}-${domain}`,
  title,
  context: domain,
  sharedEnding: ".appboxes.co",
  note
})
const row = (title, context) => ({ id: title, title, context })

const groups = [
  {
    id: "apps",
    own: true,
    items: [
      app("Nginx & PHP 8.3", "site.ada.appboxes.co", "ada"),
      app("Wordpress", "wordpress.ada.appboxes.co", "ada"),
      app("Files", "box.ada.appboxes.co", "ada"),
      app("Wordpress", "journal.example.com", "media"),
      app("cylo-telegraf", undefined, "media")
    ]
  },
  {
    id: "appboxes",
    own: true,
    items: [row("ada", "cylo1.example.net"), row("media", "cylo2.example.net")]
  },
  { id: "pages", items: [row("App Store"), row("Custom Domains", "Appboxes")] },
  {
    id: "catalogue",
    items: [
      row("Adapter", "Tools"),
      row("Wordpress Toolkit", "Blogs"),
      row("Wordpress", "Blogs"),
      row("Media Server", "Streaming")
    ]
  },
  { id: "docs", items: [row("App Boost", "Using Appbox")] },
  { id: "blog", items: [row("Moving a Wordpress site", "12 Mar 2026")] }
]

/** "group: title, title | group: title", which is easy to compare. */
const find = (typed) =>
  searchIn(groups, typed)
    .map(({ id, items }) => `${id}: ${items.map((i) => i.title).join(", ")}`)
    .join(" | ")
const domains = (typed) =>
  (searchIn(groups, typed).find(({ id }) => id === "apps")?.items ?? [])
    .map((item) => item.context)
    .join(", ")

/* The person's own things come first, however well anything else matches */
assert.equal(
  find("wordpress"),
  "apps: Wordpress, Wordpress | catalogue: Wordpress, Wordpress Toolkit | blog: Moving a Wordpress site"
)
assert.equal(
  find("media"),
  "appboxes: media | apps: Wordpress, cylo-telegraf | catalogue: Media Server"
)
assert.ok(find("app").startsWith("pages: App Store"))

/* An app is found by its full domain, a part of it, or its Appbox */
assert.equal(domains("wordpress.ada.appboxes.co"), "wordpress.ada.appboxes.co")
assert.equal(domains("journal"), "journal.example.com")
assert.equal(domains("example.com"), "journal.example.com")
assert.equal(
  domains("ada"),
  "site.ada.appboxes.co, wordpress.ada.appboxes.co, box.ada.appboxes.co"
)

/* The ending every Appbox shares finds nothing by itself */
assert.equal(domains("appboxes"), "")
assert.equal(domains(".co"), "journal.example.com")
// "box" is in that ending too, but this app has it in its own part
assert.equal(domains("box"), "box.ada.appboxes.co")

/* Every word has to be there, in any order and any part */
assert.equal(domains("ada wordpress"), "wordpress.ada.appboxes.co")
assert.equal(domains("ada journal"), "")

/* Case and outer spaces don't matter */
assert.equal(find("  WordPress "), find("wordpress"))
assert.equal(find("nothing like it"), "")

/* Before anything is typed: the groups as given, six rows each */
const many = [
  { id: "empty", items: [] },
  { id: "full", items: Array.from({ length: 20 }, (_, i) => row(`Row ${i}`)) }
]
assert.equal(
  searchIn(many, " ")
    .map(({ id }) => id)
    .join(),
  "full"
)
assert.equal(searchIn(many, "")[0].items.length, 6)
assert.equal(searchIn(many, "row")[0].items.length, 12)

console.log("search logic: all checks passed")
