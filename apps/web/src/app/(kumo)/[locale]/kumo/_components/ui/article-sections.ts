/*
 * An article's headings for "On this page", from its MDX source. Server-side:
 * the blog and the docs read their sources there.
 */
import { getTableOfContents } from "@/lib/opendocs/utils/toc"
import type { PageSection } from "./on-this-page"

/** Blog posts repeat their title as a heading on their first line. */
const LEADING_TITLE = /^\s*#\s/

/**
 * The article's sections. With `skipTitle`, a heading on the first line is
 * the title again (as in blog posts), so the sections are the headings under
 * it. With `subsections`, each section's own headings follow it a level down.
 */
export async function articleSections(
  source: string,
  { skipTitle = false, subsections = false } = {}
): Promise<PageSection[]> {
  const top = (await getTableOfContents(source)).items ?? []
  const items = skipTitle && LEADING_TITLE.test(source) ? (top[0]?.items ?? []) : top
  return items
    .flatMap((item): PageSection[] => [
      { title: item.title, url: item.url, depth: 2 },
      ...(subsections ? (item.items ?? []) : []).map(
        (sub): PageSection => ({ title: sub.title, url: sub.url, depth: 3 })
      )
    ])
    .filter((section) => section.title && section.url)
}
