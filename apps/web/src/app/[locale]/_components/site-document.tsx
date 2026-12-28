import { Suspense } from "react"
import { NextIntlClientProvider } from "next-intl"
import { getMessages, setRequestLocale } from "next-intl/server"
import "@/styles/globals.css"
import { Analytics } from "@/components/marketing/analytics"
import { MarketingScreenshotMode } from "@/components/marketing/marketing-screenshot-mode"
import { ConsentTags, GoogleTag } from "@/components/shared/site-tags"
import { siteConfig } from "@/config/site"
import { routing } from "@/i18n/routing"
import { fontSans } from "@/lib/fonts"
import { cn } from "@/lib/utils"
import { PostHogProvider } from "@/providers/posthog-provider"
import { TanstackQueryProvider } from "@/providers/query-provider"
import { ThemeProvider } from "@/providers/theme-provider"
import "@/styles/custom-styles.css"
import "@/styles/consent-banner.css"

interface SiteDocumentProps {
  children: React.ReactNode
  params: Promise<{
    locale: string
  }>
  /** Off for the pages in app/(no-tracking); its layout says why. */
  tracking: boolean
}

/** The older design's <html>, for both of its root layouts. */
export async function SiteDocument({
  children,
  params,
  tracking
}: SiteDocumentProps) {
  const locale = (await params).locale.toString() || routing.defaultLocale
  const dir = locale === "ar" || locale === "ur" ? "rtl" : "ltr"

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
        {tracking ? (
          <ConsentTags />
        ) : (
          <meta name="referrer" content="no-referrer" />
        )}
      </head>

      <body
        className={cn(
          "bg-background min-h-screen font-sans antialiased",
          fontSans.variable
        )}
      >
        <MarketingScreenshotMode />
        {tracking && <GoogleTag />}

        <ThemeProvider enableSystem attribute="class" defaultTheme="dark">
          <TanstackQueryProvider>
            <NextIntlClientProvider messages={messages}>
              {tracking ? (
                <PostHogProvider>
                  {/* useSearchParams() inside needs a boundary for static pages */}
                  <Suspense fallback={null}>
                    <Analytics />
                  </Suspense>
                  {children}
                </PostHogProvider>
              ) : (
                children
              )}
            </NextIntlClientProvider>
          </TanstackQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
