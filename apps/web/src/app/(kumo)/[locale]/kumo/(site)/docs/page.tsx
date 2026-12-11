import { Suspense } from "react"
import type { Metadata } from "next"
import { getApps } from "@/api/appbox/apps"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../_components/kumo-routes"
import { docSections } from "../../_components/site-docs/docs-data"
import { SiteDocsHome } from "../../_components/site-docs/docs-home"
import { appIcons } from "../../_components/site-home/catalogue"

const COPY = {
  title: "Docs · Appbox",
  description:
    "How to use Appbox, its apps and its API: guides to App Boost, App Freeze, custom domains and dedicated IPv4, app set-up guides, and the developer API."
} as const

export const metadata: Metadata = {
  title: COPY.title,
  description: COPY.description
}

/** The docs overview. */
export default async function KumoDocsPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const sections = docSections((await params).locale)

  // What search engines read: the docs and their pages, in reading order.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Appbox Docs",
    description: COPY.description,
    url: absoluteUrl(kumoRoutes.docs),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: sections
        .flatMap((section) => section.pages)
        .map((page, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: page.title,
          url: absoluteUrl(kumoRoutes.doc(page.path))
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
      {/* The search lives in the URL. */}
      <Suspense>
        <SiteDocsHome sections={sections} icons={appIcons(await getApps(true))} />
      </Suspense>
    </>
  )
}
