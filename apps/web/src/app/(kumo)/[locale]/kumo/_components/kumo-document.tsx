import { Suspense } from "react"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getMessages, setRequestLocale } from "next-intl/server"
import { ThemeProvider } from "next-themes"
import { notFound } from "next/navigation"
import { Analytics } from "@/components/marketing/analytics"
import { ConsentTags, GoogleTag } from "@/components/shared/site-tags"
import { siteConfig } from "@/config/site"
import { localeDirection, routing } from "@/i18n/routing-config"
import { fontSans } from "@/lib/fonts"
import { PostHogProvider } from "@/providers/posthog-provider"
import "@/styles/consent-banner.css"
import "@/styles/kumo.css"
import { KumoProviders } from "./kumo-providers"

interface KumoDocumentProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
  /** Off for the pages in app/(kumo)/(no-tracking); its layout says why. */
  tracking: boolean
}

/** The Kumo pages' <html>, for both of their root layouts. */
export async function KumoDocument({
  children,
  params,
  tracking
}: KumoDocumentProps) {
  // Any first segment reaches this tree as [locale] (`/fonts/kumo`), so only
  // real locales get a page.
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()

  // Without this, next-intl reads the locale from request headers and every
  // page renders dynamically.
  setRequestLocale(locale)
  const messages = await getMessages()

  return (
    // data-theme="appbox": Appbox's colours and shapes over Kumo's defaults (kumo.css).
    <html
      lang={locale}
      dir={localeDirection(locale)}
      data-theme="appbox"
      suppressHydrationWarning
    >
      <head>
        <meta name="apple-mobile-web-app-title" content={siteConfig.name} />
        {tracking ? (
          <ConsentTags />
        ) : (
          <meta name="referrer" content="no-referrer" />
        )}
      </head>
      <body
        className={`${fontSans.variable} min-h-screen bg-kumo-canvas font-sans text-base text-kumo-default antialiased`}
      >
        {tracking && <GoogleTag />}
        <ThemeProvider attribute="data-mode" defaultTheme="dark" enableSystem>
          <NextIntlClientProvider messages={messages}>
            {tracking ? (
              <PostHogProvider>
                {/* useSearchParams() inside needs a boundary for static pages */}
                <Suspense fallback={null}>
                  <Analytics />
                </Suspense>
                <KumoProviders>{children}</KumoProviders>
              </PostHogProvider>
            ) : (
              <KumoProviders>{children}</KumoProviders>
            )}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
