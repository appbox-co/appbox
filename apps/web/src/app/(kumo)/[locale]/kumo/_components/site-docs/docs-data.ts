/*
 * The docs for the Kumo pages, read from apps/content/docs on the server, in
 * the visitor's language where a page has been translated.
 */
import { docsSectionTitle } from "@/config/docs"
import { routing } from "@/i18n/routing-config"
import { getAllDocs, type Doc } from "@/lib/content"
import { getTableOfContents } from "@/lib/opendocs/utils/toc"
import type { PageSection } from "../ui/on-this-page"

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

/** The page's title again, as the first line of its text. */
const LEADING_TITLE = /^\s*#\s/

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
  return all
    .filter((doc) => split(doc).locale === routing.defaultLocale)
    .map((doc) => translated.get(split(doc).path) ?? doc)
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
export function docSections(locale: string): DocSection[] {
  const bySection = new Map<string, Doc[]>()
  for (const doc of docsIn(locale)) {
    const [section] = split(doc).path.split("/")
    bySection.set(section, [...(bySection.get(section) ?? []), doc])
  }
  const rank = (id: string) =>
    SECTION_ORDER.includes(id) ? SECTION_ORDER.indexOf(id) : SECTION_ORDER.length
  return [...bySection]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([id, docs]) => ({
      id,
      title: docsSectionTitle(id),
      pages: [...docs].sort(bySort).map(linkTo)
    }))
}

/** One page: what the page shows around its text, and the text's source. */
export async function getDoc(locale: string, path: string) {
  const doc = docsIn(locale).find((item) => split(item).path === path)
  if (!doc) return null

  const sections = docSections(locale)
  const order = sections.flatMap((section) => section.pages)
  const at = order.findIndex((page) => page.path === path)
  const section = sections.find((item) => item.id === path.split("/")[0])!

  // Most pages don't repeat their title as a heading; those that do put it
  // first, and the sections are the headings under it.
  const toc = await getTableOfContents(doc.body.raw)
  const top = toc.items ?? []
  const headings: PageSection[] = []
  for (const item of LEADING_TITLE.test(doc.body.raw) ? (top[0]?.items ?? []) : top) {
    headings.push({ title: item.title, url: item.url, depth: 2 })
    for (const sub of item.items ?? []) {
      headings.push({ title: sub.title, url: sub.url, depth: 3 })
    }
  }

  return {
    page: linkTo(doc),
    section: { id: section.id, title: section.title },
    headings: doc.toc ? headings.filter((item) => item.title && item.url) : [],
    previous: order[at - 1] ?? null,
    next: order[at + 1] ?? null,
    source: doc.body.raw,
    sourceFilePath: doc._raw.sourceFilePath,
    // What "Copy as Markdown" copies: the page with its title
    markdown: LEADING_TITLE.test(doc.body.raw)
      ? doc.body.raw.trim()
      : `# ${doc.title}\n\n${doc.body.raw.trim()}`
  }
}
