import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getPolicy } from "../../../_components/site-policies/policies-data"
import { SitePolicyView } from "../../../_components/site-policies/policy-view"

interface KumoPolicyPageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateMetadata({
  params
}: KumoPolicyPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const policy = await getPolicy(locale, slug)
  if (!policy) return {}
  return {
    title: `${policy.policy.title} · Appbox`,
    description: policy.policy.description
  }
}

/** One policy. */
export default async function KumoPolicyPage({ params }: KumoPolicyPageProps) {
  const { locale, slug } = await params
  const policy = await getPolicy(locale, slug)
  if (!policy) notFound()
  return <SitePolicyView {...policy} />
}
