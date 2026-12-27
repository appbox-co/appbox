"use client"

import { useTranslations } from "next-intl"
import { BookOpenIcon, ListIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { usePublicPathname } from "../use-public-pathname"

/** A group of pages in the side column, such as a docs section. */
export interface SideNavSection {
  id: string
  title: string
  pages: { href: string; title: string }[]
}

interface SideNavProps {
  /** The list's accessible name, and the phone menu's button. */
  label: string
  /** Where "Overview", the first link, goes. */
  overview: string
  sections: SideNavSection[]
}

/**
 * Every page, by section, with the current one marked: the column beside the
 * docs and the policies. `query` narrows it to the pages whose title has it.
 */
export function SideNav({
  label,
  overview,
  sections,
  query = ""
}: SideNavProps & { query?: string }) {
  const t = useTranslations("kumo.ui")
  const pathname = usePublicPathname()
  const q = query.trim().toLowerCase()
  const current = (href: string) => (pathname === href ? "page" : undefined)
  return (
    <nav aria-label={label} className="ks-docs-nav">
      <Link
        href={overview}
        aria-current={current(overview)}
        className="ks-docs-link ks-docs-overview"
      >
        <BookOpenIcon size={15} aria-hidden="true" />
        {t("overview")}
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
                <li key={page.href}>
                  <Link
                    href={page.href}
                    aria-current={current(page.href)}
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

/** The same pages behind a button on a narrow screen. */
export function SideNavMenu(props: SideNavProps) {
  // The layout stays mounted between pages; a new key closes the menu on each.
  const pathname = usePublicPathname()
  return (
    <details key={pathname} className="ks-docs-menu">
      <summary>
        <ListIcon size={16} aria-hidden="true" />
        {props.label}
      </summary>
      <SideNav {...props} />
    </details>
  )
}
