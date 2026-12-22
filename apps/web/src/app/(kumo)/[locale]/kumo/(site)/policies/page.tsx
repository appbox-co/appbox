import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { policyGroups } from "../../_components/site-policies/policies-data"
import { SitePoliciesHome } from "../../_components/site-policies/policies-home"

interface KumoPoliciesPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({
  params
}: KumoPoliciesPageProps): Promise<Metadata> {
  const t = await getTranslations({
    locale: (await params).locale,
    namespace: "policies"
  })
  return {
    title: `${t("title")} · Appbox`,
    description: t("meta_description")
  }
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
