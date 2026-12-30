import type { Metadata } from "next"
import { siteMetadata, siteViewport } from "@/config/site-metadata"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { SiteDocument } from "./_components/site-document"

interface AppLayoutProps {
  children: React.ReactNode
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const params = await props.params
  const locale = params.locale as LocaleOptions

  return siteMetadata(locale)
}

export const dynamicParams = true

export const viewport = siteViewport

export default function RootLayout(props: AppLayoutProps) {
  return <SiteDocument {...props} tracking />
}
