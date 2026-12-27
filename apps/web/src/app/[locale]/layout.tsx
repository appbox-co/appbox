import type { Metadata } from "next"
import { getMessages, setRequestLocale } from "next-intl/server"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import "@/styles/globals.css"
import { Suspense } from "react"
import { NextIntlClientProvider } from "next-intl"
import { Analytics } from "@/components/marketing/analytics"
import { MarketingScreenshotMode } from "@/components/marketing/marketing-screenshot-mode"
import { ConsentTags, GoogleTag } from "@/components/shared/site-tags"
import { siteConfig } from "@/config/site"
import { siteMetadata, siteViewport } from "@/config/site-metadata"
import { routing } from "@/i18n/routing"
import { fontSans } from "@/lib/fonts"
import { cn } from "@/lib/utils"
import { PostHogProvider } from "@/providers/posthog-provider"
import { TanstackQueryProvider } from "@/providers/query-provider"
import { ThemeProvider } from "@/providers/theme-provider"
import "@/styles/custom-styles.css"
import "@/styles/consent-banner.css"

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

export default async function RootLayout(props: AppLayoutProps) {
  const params = await props.params
  const locale = params.locale.toString() || routing.defaultLocale
  const dir = locale === "ar" || locale === "ur" ? "rtl" : "ltr"

  const { children } = props

  // Without this, next-intl reads the locale from request headers and every
  // route under [locale] renders dynamically.
  setRequestLocale(locale)
  // The Kumo pages have their own root layout. Their text would only make every
  // page here heavier.
  const { kumo: _kumo, ...messages } = await getMessages()

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#181423" />
        <meta name="apple-mobile-web-app-title" content={siteConfig.name} />
        <ConsentTags />
      </head>

      <body
        className={cn(
          "bg-background min-h-screen font-sans antialiased",
          fontSans.variable
        )}
      >
        <MarketingScreenshotMode />
        <GoogleTag />

        <ThemeProvider enableSystem attribute="class" defaultTheme="dark">
          <TanstackQueryProvider>
            <NextIntlClientProvider messages={messages}>
              <PostHogProvider>
                {/* useSearchParams() inside needs a boundary for static pages */}
                <Suspense fallback={null}>
                  <Analytics />
                </Suspense>
                {children}
              </PostHogProvider>
            </NextIntlClientProvider>
          </TanstackQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
