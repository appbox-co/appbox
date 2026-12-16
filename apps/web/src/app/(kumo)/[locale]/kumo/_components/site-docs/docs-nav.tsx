"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@cloudflare/kumo"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { kumoRoutes } from "../kumo-routes"
import { SideNav, SideNavMenu, type SideNavSection } from "../ui/side-nav"

const LABEL = "Docs pages"

const COPY = {
  filter: "Filter",
  filterLabel: "Filter the docs pages"
} as const

/** The pages beside the docs on a wide screen, with a filter that "/" focuses. */
export function DocsSidebar({ sections }: { sections: SideNavSection[] }) {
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
      <SideNav
        label={LABEL}
        overview={kumoRoutes.docs}
        sections={sections}
        query={query}
      />
    </div>
  )
}

/** The pages behind a "Docs pages" button on a narrow screen. */
export function DocsMenu({ sections }: { sections: SideNavSection[] }) {
  return (
    <SideNavMenu label={LABEL} overview={kumoRoutes.docs} sections={sections} />
  )
}
