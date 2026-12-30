"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  BookOpenIcon,
  HardDrivesIcon,
  NewspaperIcon
} from "@phosphor-icons/react"
import type { CyloSummary } from "@/api/cylos/cylos"
import { isSection, useDashboardNav } from "./dashboard-nav"
import { kumoRoutes } from "./kumo-routes"
import type { SearchGroup } from "./search-logic"
import type { SiteSearchData } from "./site/site-search"
import { AppIcon } from "./ui/app-icon"
import type { StripApp } from "./ui/app-strip"

/** What the search lists for someone signed in. */
export interface AccountSearchData {
  cylos: CyloSummary[]
  appsByCylo: ReadonlyMap<number, StripApp[]>
  isAdmin: boolean
}

const NOTHING: SiteSearchData = { apps: [], docs: [], posts: [] }

const SiteSearchContext = createContext(NOTHING)

/**
 * Gives the signed-in pages the apps, docs and posts that `AppShell` searches.
 * They come as a promise, so no page waits for a search nobody has opened.
 */
export function SiteSearchProvider({
  search,
  children
}: {
  search: Promise<SiteSearchData>
  children: ReactNode
}) {
  const [site, setSite] = useState(NOTHING)

  useEffect(() => {
    search.then(setSite, (error) =>
      console.error("The search's apps, docs and posts didn't load:", error)
    )
  }, [search])

  return <SiteSearchContext value={site}>{children}</SiteSearchContext>
}

export function useSiteSearch() {
  return useContext(SiteSearchContext)
}

const formatDate = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  })

/**
 * Everything the ⌘K search lists, the same on every page: the person's own apps
 * and Appboxes and the dashboard's pages when they are signed in, then the
 * catalogue, the docs and the blog.
 */
export function useSearchGroups(
  site: SiteSearchData,
  account: AccountSearchData | null
): SearchGroup[] {
  const tShell = useTranslations("kumo.shell")
  const tSidebar = useTranslations("dashboard.sidebar")
  const tInstalled = useTranslations("kumo.installed")
  const tSite = useTranslations("site")
  const locale = useLocale()
  const nav = useDashboardNav(account?.isAdmin ?? false)
  const signedIn = account !== null

  const siteGroups = useMemo<SearchGroup[]>(
    () => [
      {
        id: "catalogue",
        label: signedIn ? tSidebar("appstore") : tSite("navigation.apps"),
        items: site.apps.map((app) => ({
          id: `catalogue-${app.name}`,
          title: app.name,
          context: app.category,
          href:
            signedIn && app.id
              ? kumoRoutes.appStoreApp(app.id)
              : kumoRoutes.app(app.name),
          icon: <AppIcon icon={app.icon} name={app.name} />
        }))
      },
      {
        id: "docs",
        label: tSite("words.docs"),
        items: site.docs.map((doc) => ({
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
        items: site.posts.map((post) => ({
          id: `post-${post.href}`,
          title: post.title,
          context: formatDate(post.date, locale),
          href: post.href,
          icon: <NewspaperIcon size={16} />
        }))
      }
    ],
    [site, signedIn, tSidebar, tSite, locale]
  )

  if (!account) return siteGroups

  const { cylos, appsByCylo } = account
  const apps = cylos.flatMap((cylo) =>
    (appsByCylo.get(cylo.id) ?? []).map((app) => ({ app, cylo }))
  )
  // Stable sort, so pinned apps lead without reordering within each Appbox.
  apps.sort((a, b) => Number(b.app.pinned) - Number(a.app.pinned))

  return [
    {
      id: "apps",
      label: tInstalled("title"),
      own: true,
      items: apps.map(({ app, cylo }) => ({
        id: `app-${app.id}`,
        title: app.name,
        context: app.domain,
        // ada.appboxes.co: other Appboxes' addresses end in .appboxes.co too
        sharedEnding: cylo.domain?.slice(cylo.domain.indexOf(".")),
        note: cylo.name,
        href: kumoRoutes.installedApp(app.id),
        icon: <AppIcon icon={app.icon} name={app.name} />
      }))
    },
    {
      id: "appboxes",
      label: tSidebar("appboxes"),
      own: true,
      items: cylos.map((cylo) => ({
        id: `cylo-${cylo.id}`,
        title: cylo.name,
        context: cylo.server_name,
        href: kumoRoutes.appbox(cylo.id),
        icon: <HardDrivesIcon size={16} />
      }))
    },
    {
      id: "pages",
      label: tShell("goTo"),
      items: nav.flatMap((group) =>
        group.items.flatMap((item) =>
          (isSection(item) ? item.children : [item]).map((page) => ({
            id: `page-${page.href}`,
            title: page.label,
            context: isSection(item) ? item.label : undefined,
            href: page.href,
            external: page.external,
            icon: <item.icon size={16} />
          }))
        )
      )
    },
    ...siteGroups
  ]
}
