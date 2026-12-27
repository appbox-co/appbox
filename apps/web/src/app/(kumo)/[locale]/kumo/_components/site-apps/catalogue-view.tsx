"use client"

import { useLocale, useTranslations } from "next-intl"
import { Button, Empty } from "@cloudflare/kumo"
import { PackageIcon } from "@phosphor-icons/react"
import { AppFilterBar, useFilterQuery } from "../appstore/app-filter-bar"
import {
  AppCard,
  appGridClass,
  FeaturedCard
} from "../appstore/app-store-cards"
import {
  CategoryTiles,
  RankedList,
  Section
} from "../appstore/app-store-discover"
import { useAppStoreFilters } from "../appstore/use-app-store-filters"
import { EMPTY_IN_CARD } from "../shared"
import { useDayFormat } from "../ui/short-date"
import { timeOf } from "../ui/sort-head"
import type { ListedApp } from "./catalogue-data"

/** The public feed has no install counts, so there's no "Most popular" here. */
const SORT_OPTIONS = [
  { value: "name", label: "sortName" },
  { value: "rating", label: "highestRated" },
  { value: "newest", label: "sortNewest" },
  { value: "updated", label: "recentlyUpdated" }
] as const
const DEFAULT_SORT = "name"

const FEATURED_LIMIT = 3
const CHART_LIMIT = 5

/** Nobody is signed in to the public catalogue, so nothing shows as installed. */
const NOT_INSTALLED = new Map<number, number>()

function sorter(sort: string, locale: string) {
  const byName = (a: ListedApp, b: ListedApp) =>
    a.display_name.localeCompare(b.display_name, locale, {
      sensitivity: "base"
    })
  switch (sort) {
    case "rating":
      return (a: ListedApp, b: ListedApp) => b.rating - a.rating || byName(a, b)
    case "newest":
      return (a: ListedApp, b: ListedApp) =>
        timeOf(b.created_at) - timeOf(a.created_at)
    case "updated":
      return (a: ListedApp, b: ListedApp) =>
        timeOf(b.updated_at) - timeOf(a.updated_at) || byName(a, b)
    default:
      return byName
  }
}

function AppGrid({ apps }: { apps: ListedApp[] }) {
  return (
    <ul className={appGridClass}>
      {apps.map((app) => (
        <li key={app.id} className="min-w-0">
          <AppCard app={app} />
        </li>
      ))}
    </ul>
  )
}

/**
 * The public catalogue: the App Store's store front and search, over the
 * public feed. Filters live in the URL, with the App Store's parameter names.
 */
export function SiteCatalogueView({ apps }: { apps: ListedApp[] }) {
  const t = useTranslations("kumo.appPage")
  const tCommon = useTranslations("kumo.common")
  const locale = useLocale()
  const formatDay = useDayFormat()
  const { filters, setFilters, resetFilters } = useAppStoreFilters()
  const { query, changeQuery, clearQuery } = useFilterQuery(filters, setFilters)

  const reset = () => {
    clearQuery()
    resetFilters()
  }

  const categoryCounts = new Map<string, number>()
  for (const app of apps) {
    for (const { label } of app.categories) {
      categoryCounts.set(label, (categoryCounts.get(label) ?? 0) + 1)
    }
  }
  const categories = [...categoryCounts].map(([name, count]) => ({
    name,
    count
  }))
  const slotOptions = [...new Set(apps.map((app) => app.app_slots))]
    .sort((a, b) => a - b)
    .map(String)

  const filtered =
    filters.q !== "" ||
    filters.category !== undefined ||
    filters.slots !== undefined ||
    filters.sort !== undefined
  const search = filters.q.toLowerCase()
  const results = apps
    .filter(
      (app) =>
        (!search ||
          [
            app.display_name,
            app.publisher,
            app.short_description,
            ...app.categories.map((category) => category.label)
          ]
            .join(" ")
            .toLowerCase()
            .includes(search)) &&
        (!filters.category ||
          app.categories.some(
            (category) => category.label === filters.category
          )) &&
        (!filters.slots || app.app_slots === Number(filters.slots))
    )
    .sort(sorter(filters.sort ?? DEFAULT_SORT, locale))

  const top = (sort: string) =>
    [...apps].sort(sorter(sort, locale)).slice(0, CHART_LIMIT)

  return (
    <>
      <section className="ks-cell">
        <div className="ks-apps-hero">
          <h1 className="ks-h1">
            {t("catalogueTitle")}
            <span>{t("catalogueCount", { count: apps.length })}</span>
          </h1>
          <p className="ks-lead text-kumo-subtle">{t("catalogueLead")}</p>
        </div>
        <div className="ks-apps-search grid gap-3">
          <AppFilterBar
            query={query}
            onQueryChange={changeQuery}
            filters={filters}
            onFiltersChange={setFilters}
            categories={[...categories]
              .sort((a, b) => a.name.localeCompare(b.name, locale))
              .map((category) => ({
                value: category.name,
                label: category.name,
                count: category.count
              }))}
            slotOptions={slotOptions}
            sortOptions={SORT_OPTIONS.map(({ value, label }) => ({
              value,
              label: t(label)
            }))}
            defaultSort={DEFAULT_SORT}
          />
          {filtered && (
            <div className="flex min-h-6.5 items-center justify-between gap-3">
              <p className="text-kumo-subtle" aria-live="polite">
                {t("found", { count: results.length })}
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                {t("backToStore")}
              </Button>
            </div>
          )}
        </div>
      </section>

      {filtered ? (
        <section className="ks-cell ks-apps-sec">
          {results.length > 0 ? (
            <AppGrid apps={results} />
          ) : (
            <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
              <Empty
                className={EMPTY_IN_CARD}
                icon={<PackageIcon size={40} />}
                title={t("emptyTitle")}
                description={t("emptyText")}
                contents={
                  <Button variant="secondary" onClick={reset}>
                    {tCommon("clearFilters")}
                  </Button>
                }
              />
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="ks-cell ks-apps-sec">
            <Section title={t("featured")} description={t("featuredHint")}>
              <ul className="grid list-none grid-cols-1 gap-4 md:grid-cols-3">
                {apps
                  .filter((app) => app.featured === 1)
                  .sort(sorter("newest", locale))
                  .slice(0, FEATURED_LIMIT)
                  .map((app) => (
                    <li key={app.id} className="min-w-0">
                      <FeaturedCard app={app} cover={app.cover} />
                    </li>
                  ))}
              </ul>
            </Section>
          </section>

          <section className="ks-cell ks-apps-sec">
            <Section title={t("charts")} description={t("chartsHint")}>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <RankedList
                  title={t("highestRated")}
                  apps={top("rating")}
                  installed={NOT_INSTALLED}
                  onSeeAll={() => setFilters({ sort: "rating" })}
                />
                <RankedList
                  title={t("newArrivals")}
                  apps={top("newest")}
                  installed={NOT_INSTALLED}
                  onSeeAll={() => setFilters({ sort: "newest" })}
                />
                <RankedList
                  title={t("recentlyUpdated")}
                  apps={top("updated")}
                  installed={NOT_INSTALLED}
                  detail={(app) => {
                    const listed = app as ListedApp
                    return `${listed.updated_version} · ${formatDay(listed.updated_at)}`
                  }}
                  onSeeAll={() => setFilters({ sort: "updated" })}
                />
              </div>
            </Section>
          </section>

          <section className="ks-cell ks-apps-sec">
            <Section title={t("categories")}>
              <CategoryTiles
                tiles={[...categories]
                  .sort(
                    (a, b) =>
                      b.count - a.count || a.name.localeCompare(b.name, locale)
                  )
                  .map((category) => ({
                    key: category.name,
                    name: category.name,
                    count: category.count
                  }))}
                onSelect={(category) => setFilters({ category })}
              />
            </Section>
          </section>

          <section className="ks-cell ks-apps-sec">
            <Section
              title={t("allApps")}
              description={t("allAppsHint", { count: apps.length })}
            >
              <AppGrid apps={results} />
            </Section>
          </section>
        </>
      )}
    </>
  )
}
