"use client"

import { useLocale, useTranslations } from "next-intl"
import { Button, Empty } from "@cloudflare/kumo"
import { ArrowsLeftRightIcon } from "@phosphor-icons/react"
import { AppFilterBar, useFilterQuery } from "../appstore/app-filter-bar"
import { appGridClass } from "../appstore/app-store-cards"
import { Section } from "../appstore/app-store-discover"
import { useAppStoreFilters } from "../appstore/use-app-store-filters"
import { EMPTY_IN_CARD } from "../shared"
import { timeOf } from "../ui/sort-head"
import { AlternativeCard } from "./alternative-card"
import type { ListedAlternative } from "./alternatives-data"

const SORT_OPTIONS = [
  { value: "name", label: "sortName" },
  { value: "updated", label: "sortUpdated" }
] as const
const DEFAULT_SORT = "name"

/** The hosting platforms' category, as the URL names it. */
const PLATFORMS = "Hosting platforms"

/** The catalogue categories of a page's apps, or "Hosting platforms". */
function categoriesOf(page: ListedAlternative) {
  return page.platform
    ? [PLATFORMS]
    : [...new Set(page.apps.flatMap((app) => app.categories))]
}

function Grid({ pages }: { pages: ListedAlternative[] }) {
  return (
    <ul className={appGridClass}>
      {pages.map((page) => (
        <li key={page.slug} className="min-w-0">
          <AlternativeCard page={page} />
        </li>
      ))}
    </ul>
  )
}

/**
 * The alternatives index: the catalogue's search bar over every page, then
 * the pages as cards in two groups, services and hosting platforms. Filters
 * live in the URL, with the catalogue's parameter names.
 */
export function SiteAlternativesView({
  pages
}: {
  pages: ListedAlternative[]
}) {
  const t = useTranslations("kumo.alternatives")
  const tCommon = useTranslations("kumo.common")
  const tNav = useTranslations("site.navigation")
  const locale = useLocale()
  const { filters, setFilters, resetFilters } = useAppStoreFilters()
  const { query, changeQuery, clearQuery } = useFilterQuery(filters, setFilters)

  const reset = () => {
    clearQuery()
    resetFilters()
  }

  const categoryCounts = new Map<string, number>()
  for (const page of pages) {
    for (const category of categoriesOf(page)) {
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1)
    }
  }

  const filtered = filters.q !== "" || filters.category !== undefined
  const search = filters.q.toLowerCase()
  const byName = (a: ListedAlternative, b: ListedAlternative) =>
    a.name.localeCompare(b.name, locale, { sensitivity: "base" })
  const results = pages
    .filter(
      (page) =>
        (!search ||
          [page.name, page.summary, ...page.apps.map((app) => app.name)]
            .join(" ")
            .toLowerCase()
            .includes(search)) &&
        (!filters.category || categoriesOf(page).includes(filters.category))
    )
    .sort(
      filters.sort === "updated"
        ? (a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt) || byName(a, b)
        : byName
    )
  const services = results.filter((page) => !page.platform)
  const hosting = results.filter((page) => page.platform)

  return (
    <>
      <section className="ks-cell">
        <div className="ks-apps-hero">
          <h1 className="ks-h1">
            {tNav("alternatives")}
            <span>{t("serviceCount", { count: pages.length })}</span>
          </h1>
          <p className="ks-lead text-kumo-subtle">{t("lead")}</p>
        </div>
        <div className="ks-apps-search grid gap-3">
          <AppFilterBar
            query={query}
            onQueryChange={changeQuery}
            filters={filters}
            onFiltersChange={setFilters}
            categories={[...categoryCounts]
              .map(([name, count]) => ({
                value: name,
                label: name === PLATFORMS ? t("platforms") : name,
                count
              }))
              .sort((a, b) => a.label.localeCompare(b.label, locale))}
            slotOptions={[]}
            sortOptions={SORT_OPTIONS.map(({ value, label }) => ({
              value,
              label: t(label)
            }))}
            defaultSort={DEFAULT_SORT}
            searchLabel={t("search")}
          />
          {filtered && (
            <div className="flex min-h-6.5 items-center justify-between gap-3">
              <p className="text-kumo-subtle" aria-live="polite">
                {t("found", { count: results.length })}
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                {tCommon("clearFilters")}
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="ks-cell ks-apps-sec">
        {results.length > 0 ? (
          <div className="grid grid-cols-1 gap-12">
            {services.length > 0 && (
              <Section title={t("services")} description={t("servicesHint")}>
                <Grid pages={services} />
              </Section>
            )}
            {hosting.length > 0 && (
              <Section title={t("hosting")} description={t("hostingHint")}>
                <Grid pages={hosting} />
              </Section>
            )}
          </div>
        ) : (
          <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
            <Empty
              className={EMPTY_IN_CARD}
              icon={<ArrowsLeftRightIcon size={40} />}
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
    </>
  )
}
