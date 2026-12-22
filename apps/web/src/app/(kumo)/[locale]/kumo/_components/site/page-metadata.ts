import type { Metadata } from "next"
import { siteConfig } from "@/config/site"
import { getPathname } from "@/i18n/routing"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { getObjectValueByLocale } from "@/lib/opendocs/utils/locale"
import { absoluteUrl } from "@/lib/utils"

interface PageMetadata {
  locale: string
  /** The page's public path, from kumoRoutes. */
  path: string
  title: string
  /** Left out, the site's own description is used. */
  description?: string
  keywords?: string[]
  /** What a shared link shows, when it isn't the site's own picture. */
  image?: { url: string; alt: string }
  /** For a blog post: when it was published, and by whom. */
  article?: { publishedTime: string; author: string }
}

/** A public page's metadata: its canonical address, and how a link to it looks when shared. */
export function pageMetadata({
  locale,
  path,
  title,
  description = getObjectValueByLocale(
    siteConfig.description,
    locale as LocaleOptions
  ),
  keywords,
  image,
  article
}: PageMetadata): Metadata {
  const url = absoluteUrl(getPathname({ locale, href: path }))
  const shared = {
    title,
    description,
    url,
    siteName: siteConfig.name,
    images: [
      image ?? {
        ...siteConfig.og.size,
        url: siteConfig.og.image,
        alt: siteConfig.name
      }
    ]
  }
  return {
    title,
    description,
    keywords,
    alternates: { canonical: url },
    openGraph: article
      ? {
          ...shared,
          type: "article",
          publishedTime: article.publishedTime,
          authors: article.author
        }
      : { ...shared, type: "website" },
    ...(article && { twitter: { card: "summary_large_image" } })
  }
}
