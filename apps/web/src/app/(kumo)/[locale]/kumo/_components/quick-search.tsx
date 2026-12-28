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
import { searchIn, type SearchGroup, type SearchItem } from "./search-logic"

const QuickSearchContext = createContext<() => void>(() => {})

/** Returns a function that opens the quick search palette. */
export function useQuickSearch() {
  return useContext(QuickSearchContext)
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
