import type { ReactNode } from "react"
import { unstable_cache } from "next/cache"
import { getApps } from "@/api/appbox/apps"
import "@/styles/kumo-site.css"
import { SiteFooter } from "../_components/site/site-footer"
import { siteSearchData } from "../_components/site/site-search"
import { SiteShell } from "../_components/site/site-shell"

/**
 * The docs and policies are kept for an hour once rendered. A page is kept only
 * as long as the shortest-lived thing it read, so reading this makes it a minute.
 */
const retrySoon = unstable_cache(async () => null, ["retry-soon"], {
  revalidate: 60
})

/**
 * Layout for the public pages on Kumo: header, footer and the ⌘K search
 * over the public catalogue (cached for an hour, as on the marketing pages),
 * the docs and the blog.
 */
export default async function KumoSiteLayout({
  children,
  params
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const apps = await getApps(true)
  // The API couldn't be read, so the header and the search have no apps.
  if (!apps.length) await retrySoon()
  const search = await siteSearchData(locale, apps)

  return (
    <SiteShell search={search} footer={<SiteFooter />}>
      {children}
    </SiteShell>
  )
}
