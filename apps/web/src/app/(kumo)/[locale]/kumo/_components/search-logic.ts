import type { ReactNode } from "react"

export interface SearchItem {
  id: string
  title: string
  /** Shown after the title in a quieter colour, e.g. an app's domain. */
  context?: string
  /** How every item's `context` ends, so it finds nothing by itself. */
  sharedEnding?: string
  /** Shown at the end of the row, e.g. the Appbox an app is on. */
  note?: string
  href: string
  external?: boolean
  icon: ReactNode
}

export interface SearchGroup {
  id: string
  label: string
  /** The person's own things, which come before every other group. */
  own?: boolean
  items: SearchItem[]
}

/** Rows per group before the user types, and once they have. */
const IDLE_LIMIT = 6
const MATCH_LIMIT = 12

/**
 * How well an item matches what was typed, 0 for best. Null when a word isn't
 * in it at all.
 */
function rankOf(item: SearchItem, query: string): number | null {
  const words = query.split(/\s+/)
  const title = item.title.toLowerCase()
  const note = item.note?.toLowerCase() ?? ""
  const context = item.context?.toLowerCase() ?? ""
  const ending = item.sharedEnding?.toLowerCase()
  const contextEnd =
    ending && context.endsWith(ending)
      ? context.length - ending.length
      : context.length

  const matches = words.every((word) => {
    if (title.includes(word) || note.includes(word)) return true
    const at = context.indexOf(word)
    return at !== -1 && at < contextEnd
  })
  if (!matches) return null
  if (title === query) return 0
  if (title.startsWith(query)) return 1
  if (title.includes(` ${query}`)) return 2
  return words.every((word) => title.includes(word)) ? 3 : 4
}

/** The person's own things first, then whatever matches best. */
export function searchIn(groups: SearchGroup[], typed: string): SearchGroup[] {
  const query = typed.trim().toLowerCase()
  if (!query) {
    return groups
      .map((group) => ({ ...group, items: group.items.slice(0, IDLE_LIMIT) }))
      .filter((group) => group.items.length > 0)
  }

  return groups
    .map((group) => {
      const found = group.items
        .flatMap((item) => {
          const rank = rankOf(item, query)
          return rank === null ? [] : [{ item, rank }]
        })
        .sort((a, b) => a.rank - b.rank)
      return {
        group: {
          ...group,
          items: found.slice(0, MATCH_LIMIT).map(({ item }) => item)
        },
        best: found[0]?.rank
      }
    })
    .filter((result) => result.best !== undefined)
    .sort(
      (a, b) =>
        Number(b.group.own ?? false) - Number(a.group.own ?? false) ||
        a.best - b.best
    )
    .map(({ group }) => group)
}
