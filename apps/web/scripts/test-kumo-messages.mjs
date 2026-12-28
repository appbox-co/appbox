/*
 * A message that a language lacks is shown in English without a warning
 * (src/i18n/request.ts). This finds the ones the Kumo pages use, and
 * translations whose placeholders don't match the English.
 */
import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import { createRequire } from "node:module"

const LOCALES = new URL("../src/i18n/locales/", import.meta.url)
const PAGES = new URL("../src/app/(kumo)/", import.meta.url)

/** Not translated yet: the backup screens, which are behind a switch. */
const ENGLISH_ONLY = ["appboxmanager.backups."]

// The parser next-intl formats messages with, found through next-intl.
const { parse } = ["next-intl", "use-intl", "intl-messageformat"].reduce(
  (from, name) => createRequire(from.resolve(name)),
  createRequire(import.meta.url)
)("@formatjs/icu-messageformat-parser")

const read = async (file) =>
  JSON.parse(await readFile(new URL(file, LOCALES), "utf8"))

/** Every message by its full name. */
function flatten(messages, prefix = "") {
  return Object.entries(messages).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? flatten(value, `${prefix}${key}.`)
      : [[prefix + key, value]]
  )
}

/**
 * The placeholders, tags and `select` branches in a message. The FAQ's answers
 * are HTML, which the pages show without formatting it.
 */
function shape(message) {
  if (/<\w+ class=/.test(message)) return "html"
  const parts = new Set()
  const visit = (elements) => {
    for (const element of elements) {
      // 0 is text and 7 is the # of a plural.
      if (element.type !== 0 && element.type !== 7) parts.add(element.value)
      for (const [name, option] of Object.entries(element.options ?? {})) {
        if (element.type === 5) parts.add(`${element.value}=${name}`)
        visit(option.value)
      }
      if (element.children) visit(element.children)
    }
  }
  visit(parse(message))
  return [...parts].sort().join(" ")
}

/**
 * The messages the pages use: every text in them that names one in a namespace
 * the pages open, whether it is passed to the translator, kept in a list first
 * or used in a file that is handed the translator. For a name with a variable
 * part, such as `status.${key}`, that is all of them.
 */
function namesIn(source, known) {
  const openings = source.matchAll(
    /(?:getTranslations|useTranslations)\(\s*(?:\{[^}]*?namespace:\s*)?(?:"([^"]*)")?/g
  )
  const namespaces = new Set(Array.from(openings, ([, name]) => name))
  const texts = [...source.matchAll(/["`]([\w.-]+)(\$\{)?/g)]
  return [...namespaces].flatMap((namespace) =>
    texts.flatMap(([, text, variable]) => {
      const name = namespace ? `${namespace}.${text}` : text
      if (!variable) return known.has(name) ? [name] : []
      return [...known.keys()].filter((key) => key.startsWith(name))
    })
  )
}

const english = new Map(flatten(await read("en.json")))
const files = (await readdir(PAGES, { recursive: true })).filter((file) =>
  /\.tsx?$/.test(file)
)
const sources = await Promise.all(
  files.map((file) => readFile(new URL(file, PAGES), "utf8"))
)
const needed = new Set([
  ...[...english.keys()].filter((name) => name.startsWith("kumo.")),
  ...namesIn(sources.join("\n"), english)
])
for (const name of needed) {
  if (ENGLISH_ONLY.some((prefix) => name.startsWith(prefix)))
    needed.delete(name)
}
assert.ok(needed.size > 1000, "The Kumo pages' messages are found")

const problems = []
const languages = (await readdir(LOCALES)).filter(
  (file) => file.endsWith(".json") && file !== "en.json"
)
for (const file of languages) {
  const messages = new Map(flatten(await read(file)))
  for (const name of needed) {
    const message = messages.get(name)
    if (typeof message !== "string") {
      problems.push(`${file}: ${name} is missing`)
    } else if (shape(message) !== shape(english.get(name))) {
      problems.push(`${file}: ${name} has other placeholders than the English`)
    }
  }
}
assert.equal(problems.length, 0, `\n${problems.join("\n")}`)

console.log(
  `${needed.size} Kumo messages are translated in ${languages.length} languages`
)
