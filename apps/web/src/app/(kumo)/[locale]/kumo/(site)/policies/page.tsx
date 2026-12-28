import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { kumoRoutes } from "../../_components/kumo-routes"
import { policyGroups } from "../../_components/site-policies/policies-data"
import { SitePoliciesHome } from "../../_components/site-policies/policies-home"
import { pageMetadata } from "../../_components/site/page-metadata"

// Rendered on the first visit, then again at most once an hour.
export const generateStaticParams = () => []

interface KumoPoliciesPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({
  params
}: KumoPoliciesPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "policies" })
  return pageMetadata({
    locale,
    path: kumoRoutes.policies,
    title: `${t("title")} · Appbox`,
    description: t("meta_description")
  })
}

/** The policies overview. */
export default async function KumoPoliciesPage({
  params
}: KumoPoliciesPageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "policies" })
  return (
    <SitePoliciesHome
      title={t("title")}
      description={t("index_description")}
      groups={policyGroups(locale)}
    />
  )
}
