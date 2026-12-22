import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getApps } from "@/api/appbox/apps"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../../_components/kumo-routes"
import { SiteDocView } from "../../../_components/site-docs/doc-view"
import { getDoc } from "../../../_components/site-docs/docs-data"
import { pageMetadata } from "../../../_components/site/page-metadata"

// Rendered on the first visit, then kept until the next deploy.
export const generateStaticParams = () => []

interface KumoDocPageProps {
  params: Promise<{ locale: string; slug: string[] }>
}

const pathOf = (slug: string[]) => slug.join("/")

export async function generateMetadata({
  params
}: KumoDocPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const doc = await getDoc(locale, pathOf(slug))
  if (!doc) return {}
  return pageMetadata({
    locale,
    path: kumoRoutes.doc(doc.page.path),
    title: `${doc.page.title} · Appbox Docs`,
    description: doc.page.description
  })
}

/** One docs page: its text, its place in the docs and what's next. */
export default async function KumoDocPage({ params }: KumoDocPageProps) {
  const { locale, slug } = await params
  const doc = await getDoc(locale, pathOf(slug))
  if (!doc) notFound()

  // What search engines read: the page and where it sits.
  const pageUrl = absoluteUrl(kumoRoutes.doc(doc.page.path))
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: doc.page.title,
        description: doc.page.description,
        url: pageUrl,
        mainEntityOfPage: pageUrl,
        ...(doc.page.updated && { dateModified: doc.page.updated }),
        publisher: { "@type": "Organization", name: "Appbox" }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Docs",
            item: absoluteUrl(kumoRoutes.docs)
          },
          {
            "@type": "ListItem",
            position: 2,
            name: doc.page.title,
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
      <SiteDocView {...doc} apps={await getApps(true)} />
    </>
  )
}
