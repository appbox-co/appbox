import { Suspense } from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { getApps } from "@/api/appbox/apps"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../_components/kumo-routes"
import { docSections } from "../../_components/site-docs/docs-data"
import { SiteDocsHome } from "../../_components/site-docs/docs-home"
import { appIcons } from "../../_components/site-home/catalogue"
import { pageMetadata } from "../../_components/site/page-metadata"

const COPY = {
  title: "Docs · Appbox",
  description:
    "How to use Appbox, its apps and its API: what every Appbox can do, setting up apps, and the developer API."
} as const

// Rendered on the first visit, then again at most once an hour.
export const generateStaticParams = () => []

interface KumoDocsPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({
  params
}: KumoDocsPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "docs" })
  return pageMetadata({
    locale,
    path: kumoRoutes.docs,
    title: `${t("index.title")} · Appbox`,
    description: t("meta_description")
  })
}

/** The docs overview. */
export default async function KumoDocsPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const sections = await docSections((await params).locale)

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
        <SiteDocsHome
          sections={sections}
          icons={appIcons(await getApps(true))}
        />
      </Suspense>
    </>
  )
}
