import type { Metadata } from "next"
import { siteConfig } from "@/config/site"
import { siteMetadata, siteViewport } from "@/config/site-metadata"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { KumoDocument } from "./_components/kumo-document"

interface KumoRootLayoutProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export async function generateMetadata({
  params
}: KumoRootLayoutProps): Promise<Metadata> {
  const { locale } = await params
  return {
    ...siteMetadata(locale as LocaleOptions),
    title: siteConfig.name,
    // Public pages set their own (page-metadata.ts). The older design's "./"
    // would name the path under /kumo that proxy.ts rewrites to.
    alternates: undefined
  }
}

export const viewport = siteViewport

/**
 * Root layout of the Kumo pages. It doesn't import globals.css, so the pages
 * still on the older design, under app/[locale], and these don't affect each
 * other. Moving between the two trees is a full page load.
 */
export default function KumoRootLayout(props: KumoRootLayoutProps) {
  return <KumoDocument {...props} tracking />
}
