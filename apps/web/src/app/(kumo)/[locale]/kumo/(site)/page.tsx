import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { getApps } from "@/api/appbox/apps"
import { getPlans } from "@/api/appbox/plans"
import { ChatWidget } from "@/components/marketing/chat-widget"
import { faqQuestions } from "@/config/faq"
import { launchWeekFlags } from "@/config/launch-week-flags"
import {
  allUnmetered,
  appIcons,
  categoryCounts,
  planFacts,
  wallApps
} from "../_components/site-home/catalogue"
import { SiteHomeView } from "../_components/site-home/site-home-view"
import { pageMetadata } from "../_components/site/page-metadata"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "site" })
  return pageMetadata({
    locale,
    path: "/",
    title: t("meta_title"),
    description: t("description")
  })
}

/** Affiliate links carry a numeric id; anything else is ignored. */
function affiliateFrom(value: string | string[] | undefined) {
  const id = Array.isArray(value) ? value[0] : value
  return id && /^\d+$/.test(id) ? id : undefined
}

/**
 * The home page on Kumo. Figures come from the public catalogue and the
 * billing plans feed, so the copy stays true when either changes.
 */
export default async function KumoHomePage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ aff?: string | string[] }>
}) {
  const [{ aff }, { locale }, apps, plans] = await Promise.all([
    searchParams,
    params,
    getApps(true),
    getPlans()
  ])
  const t = await getTranslations({ locale, namespace: "site.faq" })

  return (
    <>
      <SiteHomeView
        icons={appIcons(apps)}
        appCount={apps.length}
        wall={wallApps(apps)}
        categories={categoryCounts(apps)}
        facts={planFacts(plans)}
        plans={plans}
        unmetered={allUnmetered(plans)}
        boostEnabled={launchWeekFlags.day_2}
        affiliateId={affiliateFrom(aff)}
        faq={{
          title: t("section.title"),
          intro: t("section.description"),
          items: faqQuestions({
            showResourceMultipliers: launchWeekFlags.day_2,
            showVps: launchWeekFlags.day_5
          }).map((question) => ({
            id: `faq-${question}`,
            question: t(`questions.${question}.title`),
            // Our own HTML, from the locale files.
            answer: (
              <div
                className="ks-faq-html"
                dangerouslySetInnerHTML={{
                  __html: t.raw(`questions.${question}.content`)
                }}
              />
            )
          }))
        }}
      />
      <ChatWidget />
    </>
  )
}
