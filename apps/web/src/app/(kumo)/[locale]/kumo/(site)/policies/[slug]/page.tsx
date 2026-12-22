import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { kumoRoutes } from "../../../_components/kumo-routes"
import { getPolicy } from "../../../_components/site-policies/policies-data"
import { SitePolicyView } from "../../../_components/site-policies/policy-view"
import { pageMetadata } from "../../../_components/site/page-metadata"

// Rendered on the first visit, then kept until the next deploy.
export const generateStaticParams = () => []

interface KumoPolicyPageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateMetadata({
  params
}: KumoPolicyPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const policy = await getPolicy(locale, slug)
  if (!policy) return {}
  return pageMetadata({
    locale,
    path: kumoRoutes.policy(policy.policy.slug),
    title: `${policy.policy.title} · Appbox`,
    description: policy.policy.description
  })
}

/** One policy. */
export default async function KumoPolicyPage({ params }: KumoPolicyPageProps) {
  const { locale, slug } = await params
  const policy = await getPolicy(locale, slug)
  if (!policy) notFound()
  return <SitePolicyView {...policy} />
}
