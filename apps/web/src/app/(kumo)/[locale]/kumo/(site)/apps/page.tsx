import { Suspense } from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { kumoRoutes } from "../../_components/kumo-routes"
import { getCatalogue } from "../../_components/site-apps/catalogue-data"
import { SiteCatalogueView } from "../../_components/site-apps/catalogue-view"
import { pageMetadata } from "../../_components/site/page-metadata"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "apps" })
  return pageMetadata({
    locale,
    path: kumoRoutes.apps,
    title: `${t("title")} · Appbox`,
    description: t("meta_description")
  })
}

/** The public catalogue on Kumo: every app in the public feed. */
export default async function KumoAppsPage() {
  const apps = await getCatalogue()

  return (
    // The view reads its filters from the URL.
    <Suspense>
      <SiteCatalogueView apps={apps} />
    </Suspense>
  )
}
