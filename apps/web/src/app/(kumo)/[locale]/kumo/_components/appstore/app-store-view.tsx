"use client"

import { useLocale, useTranslations } from "next-intl"
import { Banner, Button, cn, Empty, LinkButton } from "@cloudflare/kumo"
import {
  PackageIcon,
  StorefrontIcon,
  WarningCircleIcon
} from "@phosphor-icons/react"
import type { AppCategory, AppStoreItem } from "@/api/apps/app-store"
import { kumoRoutes } from "../kumo-routes"
import { EMPTY_IN_CARD, type Loadable } from "../shared"
import { HIDDEN_CATEGORY_ID } from "./app-categories"
import { AppFilterBar, useFilterQuery } from "./app-filter-bar"
import {
  AppCard,
  AppCardSkeleton,
  appGridClass,
  type AppCovers,
  type InstalledCounts
} from "./app-store-cards"
import { AppStoreDiscover } from "./app-store-discover"
import { DEFAULT_SORT, type AppStoreFilters } from "./use-app-store-filters"

const SORT_OPTIONS = [
  { value: "popular", labelKey: "sortPopular" },
  { value: "newest", labelKey: "sortNewest" },
  { value: "updated", labelKey: "sortUpdated" },
  { value: "rating", labelKey: "sortRating" },
  { value: "slots_asc", labelKey: "sortSlotsAsc" },
  { value: "slots_desc", labelKey: "sortSlotsDesc" }
] as const

/** Slot sizes the catalogue uses, matching the current App Store filter. */
const SLOT_OPTIONS = ["1", "2", "3", "5", "10", "12"]

const NOT_INSTALLED: InstalledCounts = new Map()

export interface AppStoreViewProps {
  /** Whole catalogue, most popular first. Feeds the store front. */
  catalogue: Loadable<AppStoreItem[]>
  /** Apps matching the current filters. Shown once any filter is set. */
  results: Loadable<AppStoreItem[]>
  /** True while a filter change is being fetched over existing results. */
  refreshing?: boolean
  categories: AppCategory[]
  /** App id → number of copies this account has installed. */
  installed?: InstalledCounts
  /** Cover screenshots for the store front's featured apps. */
  covers: AppCovers
  filters: AppStoreFilters
  onFiltersChange: (patch: Partial<AppStoreFilters>) => void
  onReset: () => void
}

/* -------------------------------------------------------------------------- */
/*  App grid                                                                   */
/* -------------------------------------------------------------------------- */

function AppGrid({
  apps,
  installed,
  refreshing = false,
  onReset
}: {
  apps: Loadable<AppStoreItem[]>
  installed: InstalledCounts
  refreshing?: boolean
  onReset: () => void
}) {
  const t = useTranslations("appstore")
  const tc = useTranslations("common")
  const tKumo = useTranslations("kumo.appstore")
  const tCommon = useTranslations("kumo.common")

  if (apps.status === "loading") {
    return (
      <div className={appGridClass}>
        {Array.from({ length: 9 }).map((_, index) => (
          <AppCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (apps.status === "error") {
    return (
      <Banner
        variant="error"
        icon={<WarningCircleIcon weight="fill" />}
        title={tc("errors.loadAppsFailed")}
      />
    )
  }

  if (apps.data.length === 0) {
    return (
      <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
        <Empty
          className={EMPTY_IN_CARD}
          icon={<PackageIcon size={40} />}
          title={tKumo("emptyTitle")}
          description={t("search.noResultsDescription")}
          contents={
            <Button variant="secondary" onClick={onReset}>
              {tCommon("clearFilters")}
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <ul
      aria-busy={refreshing}
      className={cn(appGridClass, refreshing && "opacity-60")}
    >
      {apps.data.map((app) => (
        <li key={app.id} className="min-w-0">
          <AppCard app={app} installed={installed.get(app.id)} />
        </li>
      ))}
    </ul>
  )
}

/* -------------------------------------------------------------------------- */
/*  View                                                                       */
/* -------------------------------------------------------------------------- */

export function AppStoreView({
  catalogue,
  results,
  refreshing = false,
  categories,
  installed = NOT_INSTALLED,
  covers,
  filters,
  onFiltersChange,
  onReset
}: AppStoreViewProps) {
  const t = useTranslations("appstore")
  const tKumo = useTranslations("kumo.appstore")
  const locale = useLocale()

  const { query, changeQuery, clearQuery } = useFilterQuery(
    filters,
    onFiltersChange
  )

  const reset = () => {
    clearQuery()
    onReset()
  }

  // The full catalogue is for looking an app up, so it reads A to Z.
  const alphabetical: Loadable<AppStoreItem[]> =
    catalogue.status === "ready"
      ? {
          status: "ready",
          data: [...catalogue.data].sort((a, b) =>
            a.display_name.localeCompare(b.display_name, locale, {
              sensitivity: "base"
            })
          )
        }
      : catalogue

  const visibleCategories = categories.filter(
    (category) => category.id !== HIDDEN_CATEGORY_ID
  )
  const filtered =
    filters.q !== "" ||
    filters.category !== undefined ||
    filters.slots !== undefined ||
    filters.sort !== undefined

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold">
            <StorefrontIcon aria-hidden="true" size={24} />
            {t("title")}
          </h1>
          <p className="text-kumo-subtle">{t("subtitle")}</p>
        </div>
        <LinkButton href={kumoRoutes.installedApps} variant="secondary">
          {tKumo("installedApps")}
        </LinkButton>
      </header>

      <div className="grid gap-3">
        <AppFilterBar
          query={query}
          onQueryChange={changeQuery}
          filters={filters}
          onFiltersChange={onFiltersChange}
          categories={visibleCategories.map((category) => ({
            value: String(category.id),
            label: category.display_name,
            count: category.app_count
          }))}
          slotOptions={SLOT_OPTIONS}
          sortOptions={SORT_OPTIONS.map(({ value, labelKey }) => ({
            value,
            label: tKumo(labelKey)
          }))}
          defaultSort={DEFAULT_SORT}
        />

        {filtered && (
          <div className="flex min-h-6.5 items-center justify-between gap-3">
            <p className="text-kumo-subtle" aria-live="polite">
              {results.status === "ready"
                ? tKumo("found", { count: results.data.length })
                : "\u00A0"}
            </p>
            <Button variant="ghost" size="sm" onClick={reset}>
              {tKumo("backToStoreFront")}
            </Button>
          </div>
        )}
      </div>

      {filtered ? (
        <AppGrid
          apps={results}
          installed={installed}
          refreshing={refreshing}
          onReset={reset}
        />
      ) : (
        <div className="grid grid-cols-1 gap-10 pt-2">
          {catalogue.status === "ready" && catalogue.data.length > 0 && (
            <AppStoreDiscover
              apps={catalogue.data}
              categories={categories}
              installed={installed}
              covers={covers}
              onFiltersChange={onFiltersChange}
            />
          )}

          <section className="grid grid-cols-1 gap-3">
            <div className="grid gap-1">
              <h2 className="text-lg font-semibold">{tKumo("allApps")}</h2>
              {catalogue.status === "ready" && (
                <p className="text-kumo-subtle">
                  {tKumo("allAppsHint", { count: catalogue.data.length })}
                </p>
              )}
            </div>
            <AppGrid
              apps={alphabetical}
              installed={installed}
              onReset={reset}
            />
          </section>
        </div>
      )}
    </div>
  )
}
