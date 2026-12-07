/*
 * Data for the public alternatives pages, read on the server from the public
 * API. A page names the apps it compares only in its details, so the index
 * reads every page, a few at a time, as the app pages already do.
 */
import { cache } from "react"
import {
  getAlternativePage,
  getAlternativePages,
  type AlternativePageDetails
} from "@/api/appbox/alternative-pages"
import type { AppDetails } from "@/api/appbox/hooks/use-app-details"
import { parseMarketingBlocks } from "@/lib/marketing/marketing-content"
import {
  isSafeExternalUrl,
  resolveSafeScreenshotUrl
} from "@/lib/marketing/safe-urls"
import type {
  AlternativeSectionItem,
  ComparisonMatrixRow,
  DecisionQuestionItem,
  MarketingBlock
} from "@/types/marketing-blocks"
import { kumoRoutes } from "../kumo-routes"
import { mapLimited } from "../site-apps/catalogue-data"
import { isoDate } from "../ui/api-date"

/** An alternatives page that lists an app. */
export interface AlternativeLink {
  slug: string
  name: string
}

/** An app on Appbox that a page compares. */
export interface ComparedApp {
  name: string
  icon: string
  categories: string[]
}

/** An alternatives page as the index lists it. */
export interface ListedAlternative {
  slug: string
  /** The service the page is about, such as Dropbox. */
  name: string
  summary: string
  updatedAt: string
  /** The page sets Appbox itself against other hosting platforms. */
  platform: boolean
  apps: ComparedApp[]
  /** How many options the page compares, the service itself included. */
  options: number
}

/** Where an option's button leads. */
export interface OptionLink {
  href: string
  label: string
  external: boolean
}

/** One option on a comparison page, the service itself included. */
export interface AlternativeOption {
  name: string
  label?: string
  summary: string
  bestFor?: string
  strengths: string[]
  limitations: string[]
  chooseIf?: string
  avoidIf?: string
  /** An Appbox app's icon file. Empty for Appbox itself and other services. */
  icon: string
  /** Runs on Appbox: one of its apps, or Appbox itself. */
  onAppbox: boolean
  /** Appbox itself, on the hosting platform pages. */
  appbox: boolean
  shot: { src: string; alt: string; caption?: string } | null
  link: OptionLink | null
}

export interface MatrixColumn {
  key: string
  label: string
  icon: string
  appbox: boolean
  /** A column of remarks on each row, such as "What it means", not an option. */
  note: boolean
}

export interface AlternativeView {
  slug: string
  name: string
  headline: string
  subheadline?: string
  website?: string
  updatedAt: string
  seo: { title?: string; description?: string; keywords?: string[] }
  /** The authored verdict: its heading (when it has one) and the text under it. */
  recommendation: { title?: string; content: string } | null
  matrix: {
    title?: string
    intro?: string
    columns: MatrixColumn[]
    rows: ComparisonMatrixRow[]
  } | null
  sections: { title?: string; intro?: string }
  options: AlternativeOption[]
  questions: {
    title?: string
    intro?: string
    items: DecisionQuestionItem[]
  } | null
  cta: ({ headline: string; description?: string } & OptionLink) | null
}

function blockOf<T extends MarketingBlock["type"]>(
  blocks: MarketingBlock[],
  type: T
) {
  return blocks.find(
    (block): block is Extract<MarketingBlock, { type: T }> =>
      block.type === type
  )
}

function appsOf(page: AlternativePageDetails): AppDetails[] {
  return page.alternatives.flatMap((entry) =>
    entry.type === "appbox_app" ? [entry.app] : []
  )
}

/**
 * Every alternatives page's details. A page that can't be read is left out;
 * if the list itself can't be read, this throws.
 */
const getAllPages = cache(async () => {
  const summaries = await getAlternativePages()
  const pages = await mapLimited(summaries, (summary) =>
    getAlternativePage(summary.slug).catch((error) => {
      console.error(`Could not read alternatives page ${summary.slug}`, error)
      return null
    })
  )
  return pages.filter((page): page is AlternativePageDetails => page !== null)
})

function toListed(page: AlternativePageDetails): ListedAlternative {
  const blocks = parseMarketingBlocks(page.content) ?? []
  const sections = blockOf(blocks, "alternative_sections")
  return {
    slug: page.slug,
    name: page.competitor_name,
    summary: page.summary || page.seo_description || "",
    updatedAt: isoDate(page.updated_at || page.created_at || ""),
    platform: page.alternatives.some(
      (entry) => entry.type === "appbox_platform"
    ),
    apps: appsOf(page).map((app) => ({
      name: app.display_name,
      icon: app.icon_image,
      categories: app.categories ?? []
    })),
    options: sections?.items.length ?? page.alternatives.length
  }
}

export const getAlternativesList = cache(async () =>
  (await getAllPages()).map(toListed)
)

/**
 * The alternatives pages that list an app, for its page. These links are
 * extra, so if the pages can't be read the app page goes without them.
 */
export async function alternativesFor(
  appName: string
): Promise<AlternativeLink[]> {
  try {
    return (await getAllPages())
      .filter((page) =>
        appsOf(page).some((app) => app.display_name === appName)
      )
      .map((page) => ({ slug: page.slug, name: page.competitor_name }))
  } catch (error) {
    console.error("Could not read the alternatives pages", error)
    return []
  }
}

/** Other pages that compare the same apps, or the other hosting platforms. */
export function relatedAlternatives(
  slug: string,
  list: ListedAlternative[],
  limit: number
) {
  const page = list.find((item) => item.slug === slug)
  if (!page) return []
  const names = new Set(page.apps.map((app) => app.name))
  const shared = (item: ListedAlternative) =>
    item.apps.filter((app) => names.has(app.name)).length
  return list
    .filter(
      (item) =>
        item.slug !== slug && (page.platform ? item.platform : shared(item) > 0)
    )
    .sort((a, b) => shared(b) - shared(a) || a.name.localeCompare(b.name))
    .slice(0, limit)
}

/** "Nextcloud on Appbox" is the Nextcloud app. */
const ON_APPBOX = / on Appbox$/i

const sameName = (a: string, b: string) =>
  a.localeCompare(b, "en", { sensitivity: "base" }) === 0

/**
 * The Kumo page a link in the content points to, if it points inside Appbox:
 * an app's page, or the catalogue. Links into the current design's App Store
 * name the app by id, which the page's own app list resolves.
 */
function kumoHref(url: string, apps: AppDetails[]): string | null {
  const byName = url.match(/^\/apps\/([^/?#]+)\/?$/)
  if (byName) return kumoRoutes.app(decodeURIComponent(byName[1]))
  const byId = url.match(/^\/appstore\/app\/(\d+)\/?$/)
  if (byId) {
    const app = apps.find((item) => item.id === Number(byId[1]))
    return app ? kumoRoutes.app(app.display_name) : kumoRoutes.apps
  }
  if (/^(https:\/\/(www\.)?appbox\.co)?\/apps\/?$/.test(url)) {
    return kumoRoutes.apps
  }
  return null
}

function linkFor(url: string, label: string, apps: AppDetails[]) {
  const href = kumoHref(url, apps)
  if (href) return { href, label, external: false }
  if (isSafeExternalUrl(url)) return { href: url, label, external: true }
  return null
}

function toOption(
  item: AlternativeSectionItem,
  page: AlternativePageDetails
): AlternativeOption {
  const apps = appsOf(page)
  const link = item.cta ? linkFor(item.cta.url, item.cta.label, apps) : null
  const plainName = item.name.replace(ON_APPBOX, "")
  const app =
    apps.find(
      (candidate) => link?.href === kumoRoutes.app(candidate.display_name)
    ) ?? apps.find((candidate) => sameName(candidate.display_name, plainName))
  const appbox =
    !app &&
    (link?.href === kumoRoutes.apps ||
      page.alternatives.some(
        (entry) =>
          entry.type === "appbox_platform" && sameName(entry.name, item.name)
      ))
  const src = item.screenshot && resolveSafeScreenshotUrl(item.screenshot.src)
  return {
    name: item.name,
    label: item.label,
    summary: item.summary,
    bestFor: item.best_for,
    strengths: item.strengths ?? [],
    limitations: item.limitations ?? [],
    chooseIf: item.choose_if,
    avoidIf: item.avoid_if,
    icon: app?.icon_image ?? "",
    onAppbox: Boolean(app) || appbox,
    appbox,
    shot:
      item.screenshot && src
        ? {
            src,
            alt: item.screenshot.alt || item.name,
            caption: item.screenshot.caption
          }
        : null,
    link
  }
}

/**
 * A comparison table column: the option it names, if any. Columns that name
 * no option and no other service (the "What it means" column) are remarks.
 */
function toColumn(
  column: { key: string; label: string },
  options: AlternativeOption[],
  page: AlternativePageDetails
): MatrixColumn {
  const option = options.find(
    (candidate) =>
      sameName(candidate.name, column.label) ||
      candidate.name.toLowerCase().startsWith(`${column.label.toLowerCase()} `)
  )
  if (option) {
    return { ...column, icon: option.icon, appbox: option.appbox, note: false }
  }
  const appbox = column.key === "appbox" || /^Appbox\b/.test(column.label)
  const named = page.alternatives.some(
    (entry) => entry.type !== "appbox_app" && sameName(entry.name, column.label)
  )
  return { ...column, icon: "", appbox, note: !appbox && !named }
}

/** A Markdown verdict, split from the heading it starts with. */
function recommendationOf(content: string) {
  const [first, ...rest] = content.trim().split("\n")
  const heading = first.match(/^#{1,6}\s+(.+)$/)
  return heading
    ? { title: heading[1].trim(), content: rest.join("\n").trim() }
    : { content: content.trim() }
}

/** One comparison page, or null when the API doesn't know it. */
export const getAlternative = cache(
  async (slug: string): Promise<AlternativeView | null> => {
    const page = await getAlternativePage(slug)
    if (!page) return null
    const blocks = parseMarketingBlocks(page.content) ?? []
    const meta = blockOf(blocks, "meta")
    const hero = blockOf(blocks, "hero")
    const matrix = blockOf(blocks, "comparison_matrix")
    const sections = blockOf(blocks, "alternative_sections")
    const questions = blockOf(blocks, "decision_questions")
    const verdict = blockOf(blocks, "markdown")
    const cta = blockOf(blocks, "cta")
    const options = (sections?.items ?? []).map((item) => toOption(item, page))
    const ctaLink =
      cta && linkFor(cta.button_url, cta.button_text, appsOf(page))

    return {
      slug: page.slug,
      name: page.competitor_name,
      headline: hero?.headline || `${page.competitor_name} alternatives`,
      subheadline: hero?.subheadline || page.summary,
      website:
        hero?.website_url && isSafeExternalUrl(hero.website_url)
          ? hero.website_url
          : undefined,
      updatedAt: isoDate(page.updated_at || page.created_at || ""),
      seo: {
        title: page.seo_title || meta?.title,
        description: page.seo_description || meta?.description || page.summary,
        keywords: page.seo_keywords?.length ? page.seo_keywords : meta?.keywords
      },
      recommendation: verdict ? recommendationOf(verdict.content) : null,
      matrix: matrix
        ? {
            title: matrix.title,
            intro: matrix.intro,
            columns: matrix.columns.map((column) =>
              toColumn(column, options, page)
            ),
            rows: matrix.rows
          }
        : null,
      sections: { title: sections?.title, intro: sections?.intro },
      options,
      questions: questions?.items.length
        ? {
            title: questions.title,
            intro: questions.intro,
            items: questions.items
          }
        : null,
      cta:
        cta && ctaLink
          ? { headline: cta.headline, description: cta.description, ...ctaLink }
          : null
    }
  }
)
