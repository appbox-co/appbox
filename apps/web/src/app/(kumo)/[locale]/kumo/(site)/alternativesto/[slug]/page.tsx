import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getApps } from "@/api/appbox/apps"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../../_components/kumo-routes"
import { SiteAlternativeView } from "../../../_components/site-alternatives/alternative-view"
import {
  getAlternative,
  getAlternativesList,
  relatedAlternatives
} from "../../../_components/site-alternatives/alternatives-data"
import { appIcons } from "../../../_components/site-home/catalogue"
import { pageMetadata } from "../../../_components/site/page-metadata"

const RELATED_LIMIT = 3

interface KumoAlternativePageProps {
  params: Promise<{ locale: string; slug: string }>
}

/** The page's own SEO fields, or ones built from the service's name. */
export async function generateMetadata({
  params
}: KumoAlternativePageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const page = await getAlternative(slug)
  if (!page) return {}
  return pageMetadata({
    locale,
    path: kumoRoutes.alternative(page.slug),
    title: page.seo.title || `Best ${page.name} alternatives · Appbox`,
    description: page.seo.description,
    keywords: page.seo.keywords
  })
}

/**
 * One alternatives page on Kumo: a service, and the apps on Appbox and other
 * services that can replace it. Everything comes from the public API.
 */
export default async function KumoAlternativePage({
  params
}: KumoAlternativePageProps) {
  const page = await getAlternative((await params).slug)
  if (!page) notFound()

  const [apps, list] = await Promise.all([
    getApps(true),
    // The related cards are extra, so the page goes without them on a failure.
    getAlternativesList().catch((error) => {
      console.error("Could not read the alternatives pages", error)
      return []
    })
  ])

  // What search engines read: the comparison, its options and where it sits.
  const pageUrl = absoluteUrl(kumoRoutes.alternative(page.slug))
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: page.seo.title || page.headline,
        description: page.seo.description,
        keywords: page.seo.keywords,
        url: pageUrl,
        mainEntityOfPage: pageUrl,
        dateModified: page.updatedAt,
        publisher: { "@type": "Organization", name: "Appbox" },
        about: { "@type": "Thing", name: `${page.name} alternatives` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: page.options.map((option, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: option.name
          }))
        }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Alternatives",
            item: absoluteUrl(kumoRoutes.alternatives)
          },
          {
            "@type": "ListItem",
            position: 2,
            name: page.name,
            item: pageUrl
          }
        ]
      }
    ]
  }

  return (
    <>
      <script
        type="application/ld+json"
        // Escaped, so text in the data can't close the script element.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c")
        }}
      />
      <SiteAlternativeView
        page={page}
        related={relatedAlternatives(page.slug, list, RELATED_LIMIT)}
        icons={appIcons(apps)}
      />
    </>
  )
}
