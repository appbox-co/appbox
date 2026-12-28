"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react"
import { useTranslations } from "next-intl"
import { CommandPalette } from "@cloudflare/kumo"
import { useRouter } from "@/i18n/routing"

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

const QuickSearchContext = createContext<() => void>(() => {})

/** Returns a function that opens the quick search palette. */
export function useQuickSearch() {
  return useContext(QuickSearchContext)
}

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
function searchIn(groups: SearchGroup[], typed: string): SearchGroup[] {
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

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-kumo-hairline bg-kumo-base px-1.5 py-0.5 font-sans text-xs">
      {children}
    </kbd>
  )
}

interface QuickSearchProviderProps {
  groups: SearchGroup[]
  /** The search field's hint. */
  placeholder: string
  onOpen?: () => void
  children: ReactNode
}

/**
 * Owns the ⌘K palette. Anything inside can open it with `useQuickSearch()`,
 * which is how the sidebar field and the home page search box trigger it.
 */
export function QuickSearchProvider({
  groups,
  placeholder,
  onOpen,
  children
}: QuickSearchProviderProps) {
  const t = useTranslations("kumo.shell")
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const results = useMemo(() => searchIn(groups, query), [groups, query])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  useEffect(() => {
    if (open) onOpen?.()
  }, [open, onOpen])

  const close = () => {
    setOpen(false)
    setQuery("")
  }

  const go = (item: SearchItem, newTab: boolean) => {
    close()
    if (newTab || item.external) {
      window.open(item.href, "_blank", "noopener")
    } else {
      router.push(item.href)
    }
  }

  return (
    <QuickSearchContext.Provider value={() => setOpen(true)}>
      {children}
      <CommandPalette.Root
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        items={results}
        value={query}
        onValueChange={setQuery}
        itemToStringValue={(group) => group.label}
        getSelectableItems={(all) => all.flatMap((group) => group.items)}
        onSelect={(item, { newTab }) => go(item, newTab)}
      >
        <CommandPalette.Input
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <CommandPalette.List>
          <CommandPalette.Results>
            {(group: SearchGroup) => (
              <CommandPalette.Group key={group.id} items={group.items}>
                <CommandPalette.GroupLabel>
                  {group.label}
                </CommandPalette.GroupLabel>
                <CommandPalette.Items>
                  {(item: SearchItem) => (
                    <CommandPalette.Item
                      key={item.id}
                      value={item}
                      onClick={(event) =>
                        go(item, event.metaKey || event.ctrlKey)
                      }
                    >
                      <span className="flex w-full min-w-0 items-center gap-3">
                        <span className="flex size-5 shrink-0 items-center justify-center text-kumo-subtle">
                          {item.icon}
                        </span>
                        {/* A long domain goes under the title, never cut short */}
                        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
                          <span className="max-w-full truncate">
                            {item.title}
                          </span>
                          {item.context && (
                            <span className="min-w-0 wrap-anywhere text-kumo-subtle">
                              {item.context}
                            </span>
                          )}
                        </span>
                        {item.note && (
                          <span className="max-w-1/3 shrink-0 truncate text-kumo-subtle">
                            {item.note}
                          </span>
                        )}
                      </span>
                    </CommandPalette.Item>
                  )}
                </CommandPalette.Items>
              </CommandPalette.Group>
            )}
          </CommandPalette.Results>
          <CommandPalette.Empty>{t("searchEmpty")}</CommandPalette.Empty>
        </CommandPalette.List>
        <CommandPalette.Footer>
          <span className="flex items-center gap-2">
            <Key>↑↓</Key>
            {t("toNavigate")}
          </span>
          <span className="flex items-center gap-2">
            <Key>↵</Key>
            {t("toOpen")}
          </span>
          <span className="flex items-center gap-2">
            <Key>⌘↵</Key>
            {t("inNewTab")}
          </span>
        </CommandPalette.Footer>
      </CommandPalette.Root>
    </QuickSearchContext.Provider>
  )
}
