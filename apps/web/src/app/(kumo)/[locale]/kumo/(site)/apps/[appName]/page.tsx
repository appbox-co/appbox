import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getServerSession } from "@/lib/auth/session"
import { markdownToPlainText } from "@/lib/marketing/marketing-content"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../../_components/kumo-routes"
import { APP_ICON_BASE_URL } from "../../../_components/shared"
import {
  blocksOf,
  faqOf,
  metaOf
} from "../../../_components/site-apps/app-page"
import { SiteAppView } from "../../../_components/site-apps/app-view"
import {
  alternativesFor,
  getCatalogue,
  getPublicApp
} from "../../../_components/site-apps/catalogue-data"

const RELATED_LIMIT = 4

interface KumoAppPageProps {
  params: Promise<{ appName: string }>
}

/** The marketing data's title and description, or ones built from the app. */
export async function generateMetadata({
  params
}: KumoAppPageProps): Promise<Metadata> {
  const app = await getPublicApp((await params).appName)
  if (!app) return {}
  const meta = metaOf(blocksOf(app))
  return {
    title:
      meta?.title ||
      `${app.display_name} hosting · Install in one click · Appbox`,
    description:
      meta?.description ||
      markdownToPlainText(app.short_description || app.description).slice(
        0,
        160
      ),
    keywords: meta?.keywords
  }
}

/**
 * An app's public page on Kumo. Everything comes from the public API; who's
 * signed in only decides where Install leads.
 */
export default async function KumoAppPage({ params }: KumoAppPageProps) {
  const app = await getPublicApp((await params).appName)
  if (!app) notFound()

  const [catalogue, alternatives, session] = await Promise.all([
    getCatalogue(),
    alternativesFor(app.display_name),
    getServerSession()
  ])

  const [category] = app.categories
  const related = catalogue
    .filter(
      (other) =>
        other.display_name !== app.display_name &&
        other.categories.some((entry) => entry.label === category)
    )
    .sort((a, b) => b.rating - a.rating)
    .slice(0, RELATED_LIMIT)
  const icons = Object.fromEntries(
    catalogue.map((entry) => [entry.display_name, entry.icon_image])
  )

  // What search engines read: the app, where it sits, and its questions.
  const pageUrl = absoluteUrl(kumoRoutes.app(app.display_name))
  const faq = faqOf(blocksOf(app))
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: app.display_name,
        url: pageUrl,
        applicationCategory: category,
        operatingSystem: "Appbox",
        softwareVersion: app.version,
        description: markdownToPlainText(
          app.short_description || app.description
        ),
        ...(app.icon_image && {
          image: `${APP_ICON_BASE_URL}${app.icon_image}`
        }),
        publisher: { "@type": "Organization", name: app.publisher }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Apps",
            item: absoluteUrl(kumoRoutes.apps)
          },
          {
            "@type": "ListItem",
            position: 2,
            name: app.display_name,
            item: pageUrl
          }
        ]
      },
      ...(faq.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: faq.map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: { "@type": "Answer", text: item.answer }
              }))
            }
          ]
        : [])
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
      <SiteAppView
        app={app}
        alternatives={alternatives}
        related={related}
        icons={icons}
        signedIn={Boolean(session)}
      />
    </>
  )
}
