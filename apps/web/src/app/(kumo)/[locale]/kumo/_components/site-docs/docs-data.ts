/*
 * The docs for the Kumo pages, read from apps/content/docs on the server, in
 * the visitor's language where a page has been translated.
 */
import { getTranslations } from "next-intl/server"
import { docsSectionTitle } from "@/config/docs"
import { routing } from "@/i18n/routing-config"
import { getAllDocs, type Doc } from "@/lib/content"
import { articleSections } from "../ui/article-sections"

/** A page as the sidebar and the overview list it. */
export interface DocLink {
  /** Its path under the docs, such as "platform/app-boost". */
  path: string
  title: string
  description: string
  /** When it last changed for readers (frontmatter `updated`), if known. */
  updated?: string
}

export interface DocSection {
  id: string
  title: string
  pages: DocLink[]
}

/** Sections in the order a reader needs them; any others follow, A to Z. */
const SECTION_ORDER = [
  "platform",
  "apps",
  "tutorials",
  "developer-api",
  "contributing",
  "mdx"
]

/** "en/platform/app-boost" is in "en", at "platform/app-boost". */
function split(doc: Doc) {
  const [locale, ...rest] = doc.slugAsParams.split("/")
  return { locale, path: rest.join("/") }
}

/** Every page, in the visitor's language or else in English. */
function docsIn(locale: string) {
  const all = getAllDocs()
  const translated = new Map(
    all
      .filter((doc) => split(doc).locale === locale)
      .map((doc) => [split(doc).path, doc])
  )
  // A translation follows its English page, so it shows that page's date
  // until it has one of its own.
  return all
    .filter((doc) => split(doc).locale === routing.defaultLocale)
    .map((doc) => {
      const translation = translated.get(split(doc).path)
      return translation
        ? { ...translation, updated: translation.updated ?? doc.updated }
        : doc
    })
}

/** Pages with a `sort` come first, lowest first; the rest follow by title. */
const bySort = (a: Doc, b: Doc) =>
  (a.sort ?? Infinity) - (b.sort ?? Infinity) || a.title.localeCompare(b.title)

const linkTo = (doc: Doc): DocLink => ({
  path: split(doc).path,
  title: doc.title,
  description: doc.description,
  updated: doc.updated
})

/** The sections and their pages, in reading order. */
export async function docSections(locale: string): Promise<DocSection[]> {
  const t = await getTranslations({ locale, namespace: "kumo.docs.sections" })
  // A folder without a message of its own shows its name
  const titleOf = (id: string) => {
    const key = id as Parameters<typeof t.has>[0]
    return t.has(key) ? t(key) : docsSectionTitle(id)
  }
  const bySection = new Map<string, Doc[]>()
  for (const doc of docsIn(locale)) {
    const [section] = split(doc).path.split("/")
    bySection.set(section, [...(bySection.get(section) ?? []), doc])
  }
  const rank = (id: string) =>
    SECTION_ORDER.includes(id)
      ? SECTION_ORDER.indexOf(id)
      : SECTION_ORDER.length
  return [...bySection]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([id, docs]) => ({
      id,
      title: titleOf(id),
      pages: [...docs].sort(bySort).map(linkTo)
    }))
}

/** One page: what the page shows around its text, and the text's source. */
export async function getDoc(locale: string, path: string) {
  const doc = docsIn(locale).find((item) => split(item).path === path)
  if (!doc) return null

  const sections = await docSections(locale)
  const order = sections.flatMap((section) => section.pages)
  const at = order.findIndex((page) => page.path === path)
  const section = sections.find((item) => item.id === path.split("/")[0])!

  const headings = doc.toc
    ? await articleSections(doc.body.raw, { subsections: true })
    : []

  return {
    page: linkTo(doc),
    section: { id: section.id, title: section.title },
    headings,
    previous: order[at - 1] ?? null,
    next: order[at + 1] ?? null,
    source: doc.body.raw,
    sourceFilePath: doc._raw.sourceFilePath,
    // What "Copy as Markdown" copies: the page's MDX, with its title
    markdown: `# ${doc.title}\n\n${doc.body.raw.trim()}`
  }
}
