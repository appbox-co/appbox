/*
 * Data for the public catalogue and app pages, read on the server from the
 * public API (no sign-in). Every request is cached by fetch, as on the current
 * marketing pages, so these calls cost little after the first.
 */
import { cache } from "react"
import {
  getAlternativePage,
  getAlternativePages
} from "@/api/appbox/alternative-pages"
import { AppDetailsError, getAppDetails } from "@/api/appbox/app-details"
import { getApps } from "@/api/appbox/apps"
import type { AppDetails } from "@/api/appbox/hooks/use-app-details"
import type { App } from "@/api/appbox/hooks/use-apps"
import type { ScreenshotImage } from "@/types/marketing-blocks"
import type { CardApp } from "../appstore/app-store-cards"
import { extractScreenshots } from "../appstore/screenshot-data"
import { kumoRoutes } from "../kumo-routes"
import { isoDate } from "../ui/api-date"
import { newestFirst, versionsOf } from "./app-page"

/** An app as the catalogue lists it: the card's fields and what it sorts by. */
export interface ListedApp extends CardApp {
  rating: number
  created_at: string
  /** When its newest version was added; when it was added, if it has none. */
  updated_at: string
  /** The newest version, the one `updated_at` dates. */
  updated_version: string
  /** Its first screenshot, for the featured cards. */
  cover: ScreenshotImage | null
}

/** An alternatives page that lists an app. */
export interface AlternativeLink {
  slug: string
  name: string
}

/**
 * At most this many API requests at once. On a cold cache the catalogue
 * reads every app's details and the alternatives pages, and all at once is
 * more than staging's API answers without errors.
 */
const CONCURRENT_REQUESTS = 6

/** `Promise.all` over `items`, with at most CONCURRENT_REQUESTS running. */
async function mapLimited<T, R>(items: T[], read: (item: T) => Promise<R>) {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await read(items[index])
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENT_REQUESTS, items.length) }, worker)
  )
  return results
}

function toListedApp(
  app: App,
  details: AppDetails | null,
  index: number
): ListedApp {
  const names = details?.categories ?? app.categories ?? []
  const newest = newestFirst(details?.versions ?? [])[0]
  return {
    // The public list carries ids; the fallback only keeps keys unique.
    id: details?.id ?? app.id ?? -(index + 1),
    href: kumoRoutes.app(app.display_name),
    display_name: app.display_name,
    icon_image: app.icon_image,
    featured: Number(app.featured),
    publisher: app.publisher,
    // The public feed names categories without ids; these keys are only for lists.
    categories: names.map((label, position) => ({
      key: -(position + 1),
      label
    })),
    short_description: details?.short_description ?? "",
    // Cards fall back to the description; it's long, so only sent when needed.
    description: details?.short_description ? "" : app.description,
    app_slots: Number(details?.app_slots ?? app.app_slots),
    default_version: undefined,
    version: details
      ? (versionsOf(details).current?.version ?? details.version)
      : app.version,
    // The public feed gives a net rating, not upvotes.
    score: Number(app.rating),
    rating: Number(app.rating),
    // ISO, so the browser sorts these as the server did.
    created_at: isoDate(app.created_at),
    updated_at: isoDate(newest?.created_at ?? app.created_at),
    updated_version: newest?.version ?? app.version,
    cover: extractScreenshots(details?.marketing_content)[0] ?? null
  }
}

/**
 * One app's public details, or null when the API doesn't know it. Any other
 * failure throws, so a page isn't cached as a 404 because of an API blip.
 */
export const getPublicApp = cache(
  async (name: string): Promise<AppDetails | null> => {
    try {
      return await getAppDetails(name)
    } catch (error) {
      if (error instanceof AppDetailsError && error.status === 404) return null
      throw error
    }
  }
)

/**
 * Details for an app a page only lists. If they can't be read, its card makes
 * do with the list's data rather than taking the page down.
 */
async function listedDetails(name: string) {
  try {
    return await getPublicApp(name)
  } catch (error) {
    console.error(`Could not read the public details of ${name}`, error)
    return null
  }
}

/**
 * Every public app. The public list leaves out the short description, the
 * versions and the screenshots, so each app's details are read as well.
 */
export const getCatalogue = cache(async (): Promise<ListedApp[]> => {
  const apps = await getApps(true)
  const details = await mapLimited(apps, (app) =>
    listedDetails(app.display_name)
  )
  return apps.map((app, index) => toListedApp(app, details[index], index))
})

/** The best-rated other apps in an app's first category. */
export async function getRelatedApps(
  app: AppDetails,
  limit: number
): Promise<ListedApp[]> {
  const [category] = app.categories
  const apps = (await getApps(true))
    .filter(
      (other) =>
        other.display_name !== app.display_name &&
        other.categories.includes(category)
    )
    .sort((a, b) => Number(b.rating) - Number(a.rating))
    .slice(0, limit)
  const details = await Promise.all(
    apps.map((other) => listedDetails(other.display_name))
  )
  return apps.map((other, index) => toListedApp(other, details[index], index))
}

/**
 * App name → the alternatives pages that list it. The pages name their apps
 * only in their details, so each page is read; the index is built once per
 * request. A page that can't be read is left out: the links are extra.
 */
const getAlternativesIndex = cache(async () => {
  const index = new Map<string, AlternativeLink[]>()
  const summaries = await getAlternativePages().catch((error) => {
    console.error("Could not read the alternatives pages", error)
    return []
  })
  const pages = await mapLimited(summaries, (summary) =>
    getAlternativePage(summary.slug).catch((error) => {
      console.error(`Could not read alternatives page ${summary.slug}`, error)
      return null
    })
  )
  for (const page of pages) {
    if (!page) continue
    for (const entry of page.alternatives) {
      if (entry.type !== "appbox_app") continue
      const links = index.get(entry.app.display_name) ?? []
      links.push({ slug: page.slug, name: page.competitor_name })
      index.set(entry.app.display_name, links)
    }
  }
  return index
})

export async function alternativesFor(name: string) {
  return (await getAlternativesIndex()).get(name) ?? []
}
