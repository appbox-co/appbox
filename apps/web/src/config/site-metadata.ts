import type { Metadata, Viewport } from "next"
import { siteConfig } from "@/config/site"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { getObjectValueByLocale } from "@/lib/opendocs/utils/locale"

/** What every page's metadata starts from, in both designs. */
export function siteMetadata(locale: LocaleOptions): Metadata {
  return {
    metadataBase: new URL(siteConfig.url || "https://www.appbox.co"),

    alternates: {
      canonical: "./"
    },

    title: {
      default: siteConfig.name,
      template: `%s - ${siteConfig.name}`
    },

    description: getObjectValueByLocale(siteConfig.description, locale),

    keywords: [
      "Docs",
      "Blog",
      "i18n",
      "React",
      "shadcn",
      "Next.js",
      "Radix UI",
      "Template",
      "Tailwind CSS",
      "Documentation",
      "Server Components",
      "Internationalization"
    ],

    openGraph: {
      type: "website",
      locale: "en_US",
      url: siteConfig.url,
      title: siteConfig.name,
      siteName: siteConfig.name,

      description: getObjectValueByLocale(siteConfig.description, locale),

      images: [
        {
          ...siteConfig.og.size,
          alt: siteConfig.name,
          url: siteConfig.og.image
        }
      ]
    },

    // twitter: {
    //   creator: siteConfig.links.twitter.username,
    //   title: siteConfig.name,
    //   card: 'summary_large_image',
    //   images: [siteConfig.og.image],

    //   description: getObjectValueByLocale(
    //     siteConfig.description,
    //     params.locale
    //   ),
    // },

    icons: {
      icon: [
        {
          url: "/icon-dark.svg",
          sizes: "any",
          type: "image/svg+xml"
        },
        {
          url: "/icon.png",
          sizes: "96x96",
          type: "image/png"
        },
        {
          url: "/favicon-32x32.png",
          sizes: "32x32",
          type: "image/png"
        }
      ],
      apple: [
        {
          url: "/apple-icon.png",
          sizes: "180x180",
          type: "image/png"
        }
      ],
      shortcut: "/favicon.ico"
    },

    manifest: siteConfig.url
      ? `${siteConfig.url}/manifest.webmanifest`
      : "/manifest.webmanifest"
  }
}

export const siteViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "black" }
  ]
}
