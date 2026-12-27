import { Suspense } from "react"
import type { Metadata } from "next"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../_components/kumo-routes"
import { getAlternativesList } from "../../_components/site-alternatives/alternatives-data"
import { SiteAlternativesView } from "../../_components/site-alternatives/alternatives-view"
import { pageMetadata } from "../../_components/site/page-metadata"

const COPY = {
  title: "App alternatives and comparisons · Appbox",
  description:
    "Compare Appbox-hosted apps with popular SaaS and self-hosted alternatives."
} as const

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  return pageMetadata({
    locale: (await params).locale,
    path: kumoRoutes.alternatives,
    title: COPY.title,
    description: COPY.description
  })
}

/** Every alternatives page, as cards under the catalogue's search bar. */
export default async function KumoAlternativesPage() {
  const pages = await getAlternativesList()

  // What search engines read: the pages, in the order they're listed.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "App alternatives",
    description: COPY.description,
    url: absoluteUrl(kumoRoutes.alternatives),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: [...pages]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((page, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `${page.name} alternatives`,
          url: absoluteUrl(kumoRoutes.alternative(page.slug))
        }))
    }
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
      {/* The view reads its filters from the URL. */}
      <Suspense>
        <SiteAlternativesView pages={pages} />
      </Suspense>
    </>
  )
}
