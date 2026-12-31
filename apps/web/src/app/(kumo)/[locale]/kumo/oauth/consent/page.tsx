import { Suspense } from "react"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { ConsentView } from "../../_components/oauth/consent-view"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "oauth.consent" })
  return { title: t("metaTitle") }
}

/** useSearchParams needs a Suspense boundary above it. */
export default function KumoOAuthConsentPage() {
  return (
    <Suspense>
      <ConsentView />
    </Suspense>
  )
}
