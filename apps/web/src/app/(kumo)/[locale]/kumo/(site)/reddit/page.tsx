import { randomUUID } from "node:crypto"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { headers } from "next/headers"
import { after } from "next/server"
import { getApps } from "@/api/appbox/apps"
import { getPlans } from "@/api/appbox/plans"
import { launchWeekFlags } from "@/config/launch-week-flags"
import { collectRedditAttributionFromSearchParams } from "@/lib/reddit-campaign-attribution"
import { captureRedditLandingEvent } from "@/lib/server/reddit-campaign-events"
import { kumoRoutes } from "../../_components/kumo-routes"
import {
  allUnmetered,
  appIcons,
  wallApps
} from "../../_components/site-home/catalogue"
import { RedditView } from "../../_components/site-reddit/reddit-view"
import { pageMetadata } from "../../_components/site/page-metadata"

// Each visit is counted and gets an id of its own.
export const dynamic = "force-dynamic"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "site.reddit_landing" })
  return {
    ...pageMetadata({
      locale,
      path: kumoRoutes.reddit,
      title: t("meta_title"),
      description: t("meta_description")
    }),
    robots: { index: false, follow: true }
  }
}

function toSearchParams(values: Record<string, string | string[] | undefined>) {
  return new URLSearchParams(
    Object.entries(values).flatMap(([name, value]) =>
      [value ?? []].flat().map((entry) => [name, entry])
    )
  )
}

/**
 * Where our Reddit ads lead. A visit's id and campaign go on every plan's
 * order link, so an order can be traced to its ad.
 */
export default async function KumoRedditPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const attribution = collectRedditAttributionFromSearchParams(
    toSearchParams(await searchParams)
  )
  const landingId = randomUUID()
  const userAgent = (await headers()).get("user-agent") ?? ""

  after(() =>
    captureRedditLandingEvent({
      path: "/reddit",
      attribution,
      landingId,
      userAgent
    }).catch(() => undefined)
  )

  const [apps, plans] = await Promise.all([getApps(true), getPlans()])

  return (
    <RedditView
      icons={appIcons(apps)}
      wall={wallApps(apps)}
      plans={plans}
      unmetered={allUnmetered(plans)}
      boostEnabled={launchWeekFlags.day_2}
      landingId={landingId}
      attribution={attribution}
    />
  )
}
