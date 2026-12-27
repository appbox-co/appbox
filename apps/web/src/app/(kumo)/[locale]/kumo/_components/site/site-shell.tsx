"use client"

import { useMemo, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { BookOpenIcon, NewspaperIcon } from "@phosphor-icons/react"
import { kumoRoutes } from "../kumo-routes"
import { QuickSearchProvider, type SearchGroup } from "../quick-search"
import { AppIcon } from "../ui/app-icon"
import { SiteHeader } from "./site-header"
import type { SiteSearchData } from "./site-search"

const formatDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  })

/**
 * The public pages' frame: the header, the ⌘K search over the catalogue,
 * docs and blog, and the dashed column every section sits in.
 */
export function SiteShell({
  search,
  footer,
  children
}: {
  search: SiteSearchData
  footer: ReactNode
  children: ReactNode
}) {
  const t = useTranslations("kumo.site")
  const tSite = useTranslations("site")
  const locale = useLocale()
  const groups = useMemo<SearchGroup[]>(
    () => [
      {
        id: "apps",
        label: tSite("navigation.apps"),
        items: search.apps.map((app) => ({
          id: `app-${app.name}`,
          title: app.name,
          context: app.category,
          href: kumoRoutes.app(app.name),
          icon: <AppIcon icon={app.icon} name={app.name} />
        }))
      },
      {
        id: "docs",
        label: tSite("words.docs"),
        items: search.docs.map((doc) => ({
          id: `doc-${doc.href}`,
          title: doc.title,
          context: doc.section,
          href: doc.href,
          icon: <BookOpenIcon size={16} />
        }))
      },
      {
        id: "blog",
        label: tSite("navigation.blog"),
        items: search.posts.map((post) => ({
          id: `post-${post.href}`,
          title: post.title,
          context: formatDate(post.date, locale),
          href: post.href,
          icon: <NewspaperIcon size={16} />
        }))
      }
    ],
    [search, tSite, locale]
  )

  return (
    <QuickSearchProvider groups={groups} placeholder={t("searchPlaceholder")}>
      <div className="ks-page">
        <div className="ks-frame">
          <SiteHeader appCount={search.apps.length} />
          <main>{children}</main>
          {footer}
        </div>
      </div>
    </QuickSearchProvider>
  )
}
