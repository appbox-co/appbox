import type { Metadata } from "next"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { getApps } from "@/api/appbox/apps"
import { sessionToken } from "@/lib/auth/session-cookie"
import { markdownToPlainText } from "@/lib/marketing/marketing-content"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../../_components/kumo-routes"
import { APP_ICON_BASE_URL } from "../../../_components/shared"
import { alternativesFor } from "../../../_components/site-alternatives/alternatives-data"
import {
  blocksOf,
  faqOf,
  metaOf
} from "../../../_components/site-apps/app-page"
import { SiteAppView } from "../../../_components/site-apps/app-view"
import {
  getPublicApp,
  getRelatedApps
} from "../../../_components/site-apps/catalogue-data"
import { appIcons } from "../../../_components/site-home/catalogue"
import { pageMetadata } from "../../../_components/site/page-metadata"

const RELATED_LIMIT = 4

interface KumoAppPageProps {
  params: Promise<{ locale: string; appName: string }>
}

/** The marketing data's title and description, or ones built from the app. */
export async function generateMetadata({
  params
}: KumoAppPageProps): Promise<Metadata> {
  const { locale, appName } = await params
  const app = await getPublicApp(appName)
  if (!app) return {}
  const meta = metaOf(blocksOf(app))
  return pageMetadata({
    locale,
    path: kumoRoutes.app(app.display_name),
    title:
      meta?.title ||
      `${app.display_name} hosting · Install in one click · Appbox`,
    description:
      meta?.description ||
      markdownToPlainText(app.short_description || app.description).slice(
        0,
        160
      ),
    keywords: meta?.keywords,
    ...(app.icon_image && {
      image: {
        url: `${APP_ICON_BASE_URL}${app.icon_image}`,
        alt: `${app.display_name} - Appbox`
      }
    })
  })
}

/**
 * An app's public page on Kumo. Everything comes from the public API. Whether
 * someone is signed in only decides where Install leads, so the page looks for
 * the session cookie and doesn't ask the API about it.
 */
export default async function KumoAppPage({ params }: KumoAppPageProps) {
  const app = await getPublicApp((await params).appName)
  if (!app) notFound()

  const [apps, related, alternatives, cookieStore] = await Promise.all([
    getApps(true),
    getRelatedApps(app, RELATED_LIMIT),
    alternativesFor(app.display_name),
    cookies()
  ])
  const [category] = app.categories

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
        icons={appIcons(apps)}
        signedIn={sessionToken(cookieStore) !== undefined}
      />
    </>
  )
}
