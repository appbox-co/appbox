/* eslint-disable @next/next/no-img-element */
import { getTranslations } from "next-intl/server"
import { ImageResponse } from "next/og"
import { siteConfig } from "@/config/site"
import { getAllBlogs, type Blog } from "@/lib/content"
import { getFonts } from "@/lib/og-fonts"
import type { LocaleOptions } from "@/lib/opendocs/types/i18n"
import { truncateText } from "@/lib/utils"

export const dynamic = "force-dynamic"

// Fallback URL if NEXT_PUBLIC_APP_URL is not defined
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

const fileUrl = (path: string) => new URL(path, BASE_URL).toString()

/**
 * The picture a shared post shows when it has none of its own: its title on
 * the site's dashed frame. Always dark, since it can't follow a reader's theme.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; locale: string }> }
) {
  const { slug, locale } = await params
  const post = getBlogPostBySlugAndLocale(slug, locale as LocaleOptions)

  if (!post) {
    return new ImageResponse(
      <img src={fileUrl("/og.png")} tw="w-full h-full" alt="" />,
      siteConfig.og.size
    )
  }

  const { bold, regular } = await getFonts()
  const t = await getTranslations({ locale, namespace: "site.words" })
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC"
  }).format(new Date(post.date))

  return new ImageResponse(
    <div
      tw="flex w-full h-full p-10"
      style={{
        color: "#ffffff",
        backgroundColor: "#08080f",
        backgroundImage:
          "radial-gradient(ellipse 900px 420px at 50% -10%, #1c1746, #08080f 70%)"
      }}
    >
      <div
        tw="flex flex-1 flex-col justify-between p-12"
        style={{ border: "1px dashed #34343f" }}
      >
        <img
          src={fileUrl("/appbox-logo-white.svg")}
          width={206}
          height={48}
          alt=""
        />
        <h1 tw="m-0 text-7xl font-bold" style={{ textWrap: "balance" }}>
          {truncateText(post.title)}
        </h1>
        <p tw="m-0 text-3xl" style={{ color: "#a1a1b0" }}>
          {[t("blog"), post.author?.name, date].filter(Boolean).join(" · ")}
        </p>
      </div>
    </div>,
    {
      ...siteConfig.og.size,
      fonts: [
        { name: "Geist", data: regular, style: "normal", weight: 400 },
        { name: "Geist", data: bold, style: "normal", weight: 700 }
      ]
    }
  )
}

function getBlogPostBySlugAndLocale(
  slug: string,
  locale: LocaleOptions
): Blog | undefined {
  return getAllBlogs().find((post) => {
    const [postLocale, ...slugs] = post.slugAsParams.split("/")

    return slugs.join("/") === slug && postLocale === locale
  })
}
