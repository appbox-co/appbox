"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@cloudflare/kumo"
import {
  BookOpenIcon,
  ListIcon,
  MagnifyingGlassIcon
} from "@phosphor-icons/react"
import { Link, usePathname } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"

const COPY = {
  label: "Docs pages",
  overview: "Overview",
  filter: "Filter",
  filterLabel: "Filter the docs pages",
  menu: "Docs pages"
} as const

export interface NavSection {
  id: string
  title: string
  pages: { path: string; title: string }[]
}

/** Every page, by section, with the current one marked; `query` narrows it. */
function Pages({
  sections,
  query = ""
}: {
  sections: NavSection[]
  query?: string
}) {
  const pathname = usePathname()
  const q = query.trim().toLowerCase()
  const current = (href: string) => (pathname === href ? "page" : undefined)
  return (
    <nav aria-label={COPY.label} className="ks-docs-nav">
      <Link
        href={kumoRoutes.docs}
        aria-current={current(kumoRoutes.docs)}
        className="ks-docs-link ks-docs-overview"
      >
        <BookOpenIcon size={15} aria-hidden="true" />
        {COPY.overview}
      </Link>
      {sections.map((section) => {
        const pages = section.pages.filter(
          (page) => !q || page.title.toLowerCase().includes(q)
        )
        return pages.length > 0 ? (
          <div key={section.id} className="ks-docs-group">
            <p className="ks-mono">{section.title}</p>
            <ul>
              {pages.map((page) => (
                <li key={page.path}>
                  <Link
                    href={kumoRoutes.doc(page.path)}
                    aria-current={current(kumoRoutes.doc(page.path))}
                    className="ks-docs-link"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null
      })}
    </nav>
  )
}

/** The pages beside the docs on a wide screen, with a filter that "/" focuses. */
export function DocsSidebar({ sections }: { sections: NavSection[] }) {
  const [query, setQuery] = useState("")
  const filter = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest(
        "input, textarea, select, [contenteditable]"
      )
      if (event.key !== "/" || typing || !filter.current?.offsetParent) return
      event.preventDefault()
      filter.current.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div className="ks-docs-side-in">
      <label className="ks-docs-filter">
        <MagnifyingGlassIcon size={14} aria-hidden="true" />
        <input
          ref={filter}
          type="search"
          value={query}
          placeholder={COPY.filter}
          aria-label={COPY.filterLabel}
          onChange={(event) => setQuery(event.target.value)}
        />
        <kbd className={cn(query && "invisible")}>/</kbd>
      </label>
      <Pages sections={sections} query={query} />
    </div>
  )
}

/** The pages behind a "Docs pages" button on a narrow screen. */
export function DocsMenu({ sections }: { sections: NavSection[] }) {
  // The layout stays mounted between pages; a new key closes the menu on each.
  const pathname = usePathname()
  return (
    <details key={pathname} className="ks-docs-menu">
      <summary>
        <ListIcon size={16} aria-hidden="true" />
        {COPY.menu}
      </summary>
      <Pages sections={sections} />
    </details>
  )
}
