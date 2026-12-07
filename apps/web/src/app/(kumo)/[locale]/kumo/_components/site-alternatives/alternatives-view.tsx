"use client"

import { useLocale } from "next-intl"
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

const COPY = {
  title: "Alternatives",
  count: (count: number) =>
    `${count} services, compared with apps you can run on Appbox.`,
  lead: "Each page puts a well-known service next to the apps that can replace it, with what each one does well and where it falls short.",
  search: "Search by service, such as Dropbox",
  platforms: "Hosting platforms",
  found: (count: number) =>
    `We found ${count} comparison${count === 1 ? "" : "s"}`,
  clearFilters: "Clear filters",
  services: "Services and the apps that replace them",
  servicesHint:
    "Well-known services next to the apps you can install on Appbox instead.",
  hosting: "Other ways to host apps",
  hostingHint:
    "Appbox next to platforms that host apps for you or help you host them yourself.",
  emptyTitle: "No comparisons match your search",
  emptyText: "Try another search, or clear the filters."
} as const

const SORT_OPTIONS = [
  { value: "name", label: "A to Z" },
  { value: "updated", label: "Recently updated" }
] as const
const DEFAULT_SORT = "name"

/** The catalogue categories of a page's apps, or "Hosting platforms". */
function categoriesOf(page: ListedAlternative) {
  return page.platform
    ? [COPY.platforms]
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
            {COPY.title}
            <span>{COPY.count(pages.length)}</span>
          </h1>
          <p className="ks-lead text-kumo-subtle">{COPY.lead}</p>
        </div>
        <div className="ks-apps-search grid gap-3">
          <AppFilterBar
            query={query}
            onQueryChange={changeQuery}
            filters={filters}
            onFiltersChange={setFilters}
            categories={[...categoryCounts]
              .sort(([a], [b]) => a.localeCompare(b, locale))
              .map(([name, count]) => ({ value: name, label: name, count }))}
            slotOptions={[]}
            sortOptions={SORT_OPTIONS}
            defaultSort={DEFAULT_SORT}
            searchLabel={COPY.search}
          />
          {filtered && (
            <div className="flex min-h-6.5 items-center justify-between gap-3">
              <p className="text-kumo-subtle" aria-live="polite">
                {COPY.found(results.length)}
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                {COPY.clearFilters}
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="ks-cell ks-apps-sec">
        {results.length > 0 ? (
          <div className="grid grid-cols-1 gap-12">
            {services.length > 0 && (
              <Section title={COPY.services} description={COPY.servicesHint}>
                <Grid pages={services} />
              </Section>
            )}
            {hosting.length > 0 && (
              <Section title={COPY.hosting} description={COPY.hostingHint}>
                <Grid pages={hosting} />
              </Section>
            )}
          </div>
        ) : (
          <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
            <Empty
              className={EMPTY_IN_CARD}
              icon={<ArrowsLeftRightIcon size={40} />}
              title={COPY.emptyTitle}
              description={COPY.emptyText}
              contents={
                <Button variant="secondary" onClick={reset}>
                  {COPY.clearFilters}
                </Button>
              }
            />
          </div>
        )}
      </section>
    </>
  )
}
