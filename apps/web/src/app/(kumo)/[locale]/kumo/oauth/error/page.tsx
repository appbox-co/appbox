import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { OAuthErrorView } from "../../_components/oauth/error-view"

/** Shown as it came, so cut to a length that fits a page. */
function firstParam(value: string | string[] | undefined) {
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === "string" ? text.slice(0, 500) : ""
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "oauth.error" })
  return { title: t("metaTitle") }
}

/**
 * Where /oauth/authorize sends errors it can't return to the app: anything
 * found before the app's return address is trusted, every bad request from an
 * app with an HTTPS address, and rate limiting.
 */
export default async function KumoOAuthErrorPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { error, error_description } = await searchParams
  return (
    <OAuthErrorView
      error={firstParam(error)}
      description={firstParam(error_description)}
    />
  )
}
