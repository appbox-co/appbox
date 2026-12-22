import { Suspense } from "react"
import type { Metadata } from "next"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getMessages, setRequestLocale } from "next-intl/server"
import { ThemeProvider } from "next-themes"
import { notFound } from "next/navigation"
import { Analytics } from "@/components/marketing/analytics"
import { ConsentTags, GoogleTag } from "@/components/shared/site-tags"
import { siteConfig } from "@/config/site"
import { siteMetadata, siteViewport } from "@/config/site-metadata"
import { routing } from "@/i18n/routing-config"
import { fontSans } from "@/lib/fonts"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { PostHogProvider } from "@/providers/posthog-provider"
import "@/styles/consent-banner.css"
import "@/styles/kumo.css"
import { KumoProviders } from "./_components/kumo-providers"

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
export default async function KumoRootLayout({
  children,
  params
}: KumoRootLayoutProps) {
  // Any first segment reaches this tree as [locale] (`/fonts/kumo`), so only
  // real locales get a page.
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()

  // Without this, next-intl reads the locale from request headers and every
  // page renders dynamically.
  setRequestLocale(locale)
  const messages = await getMessages()
  const dir = locale === "ar" || locale === "ur" ? "rtl" : "ltr"

  return (
    // data-theme="appbox": Appbox's colours and shapes over Kumo's defaults (kumo.css).
    <html lang={locale} dir={dir} data-theme="appbox" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-title" content={siteConfig.name} />
        <ConsentTags />
      </head>
      <body
        className={`${fontSans.variable} min-h-screen bg-kumo-canvas font-sans text-base text-kumo-default antialiased`}
      >
        <GoogleTag />
        <ThemeProvider attribute="data-mode" defaultTheme="dark" enableSystem>
          <NextIntlClientProvider messages={messages}>
            <PostHogProvider>
              {/* useSearchParams() inside needs a boundary for static pages */}
              <Suspense fallback={null}>
                <Analytics />
              </Suspense>
              <KumoProviders>{children}</KumoProviders>
            </PostHogProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
