import { Suspense } from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { TanstackQueryProvider } from "@/providers/query-provider"
import { AbuseComplainantView } from "@/app/(kumo)/[locale]/kumo/_components/site-abuse/abuse-complainant-view"

interface KumoAbuseComplainantPageProps {
  params: Promise<{ id: string; locale: string }>
}

export async function generateMetadata({
  params
}: KumoAbuseComplainantPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "kumo.account" })
  return {
    title: t("abuse.report"),
    robots: { index: false, follow: false }
  }
}

/**
 * A report as the person who sent it follows it, from the link in our email.
 * They have no account: the token in the link is what lets them in, so the
 * page is not in proxy.ts protectedPatterns.
 */
export default async function KumoAbuseComplainantPage({
  params
}: KumoAbuseComplainantPageProps) {
  const { id } = await params
  return (
    <TanstackQueryProvider>
      {/* useSearchParams needs a boundary above it. */}
      <Suspense>
        <AbuseComplainantView reportId={id} />
      </Suspense>
    </TanstackQueryProvider>
  )
}
