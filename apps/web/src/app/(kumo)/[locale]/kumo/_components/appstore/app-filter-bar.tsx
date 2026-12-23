"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { cn, InputGroup, Select } from "@cloudflare/kumo"
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react"
import {
  FILTER_BAR_INPUT,
  FILTER_BAR_SELECT,
  FilterBar
} from "../ui/filter-bar"
import type { AppStoreFilters } from "./use-app-store-filters"

/** Sentinel for "no filter": Kumo's Select needs a value for every option. */
const ALL = "all"

const SEARCH_DEBOUNCE_MS = 300

export interface FilterOption {
  value: string
  label: string
  /** Shown beside the label, e.g. how many apps a category has. */
  count?: number
}

type FiltersChange = (patch: Partial<AppStoreFilters>) => void

/** The field updates as you type; the filter (and the URL) follow after a pause. */
export function useFilterQuery(
  filters: AppStoreFilters,
  onFiltersChange: FiltersChange
) {
  const [query, setQuery] = useState(filters.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => clearTimer(timer), [])

  const changeQuery = (value: string, immediately = false) => {
    setQuery(value)
    clearTimer(timer)
    if (immediately) {
      onFiltersChange({ q: value.trim() })
    } else {
      timer.current = setTimeout(
        () => onFiltersChange({ q: value.trim() }),
        SEARCH_DEBOUNCE_MS
      )
    }
  }

  /** Empties the field without waiting, for "clear filters". */
  const clearQuery = () => {
    clearTimer(timer)
    setQuery("")
  }

  return { query, changeQuery, clearQuery }
}

/** The search field that leads the bar; the docs overview uses it alone. */
export function FilterSearchField({
  query,
  onQueryChange,
  label
}: {
  query: string
  onQueryChange: (value: string, immediately?: boolean) => void
  /** The field's placeholder and name. */
  label: string
}) {
  const tCommon = useTranslations("kumo.common")
  return (
    <InputGroup className={FILTER_BAR_INPUT}>
      <InputGroup.Addon>
        <MagnifyingGlassIcon />
      </InputGroup.Addon>
      <InputGroup.Input
        value={query}
        placeholder={label}
        aria-label={label}
        autoComplete="off"
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onQueryChange(query, true)
        }}
      />
      {query && (
        <InputGroup.Addon align="end" className="pr-1">
          <InputGroup.Button
            shape="square"
            icon={XIcon}
            aria-label={tCommon("clearSearch")}
            onClick={() => onQueryChange("", true)}
          />
        </InputGroup.Addon>
      )}
    </InputGroup>
  )
}

/**
 * The App Store's search bar: a search field joined to category, size and
 * sort selects. Shared by the dashboard's App Store, the public catalogue,
 * the alternatives index, which has no size select, and the blog, which has
 * topics for categories and no size or sort select.
 */
export function AppFilterBar({
  query,
  onQueryChange,
  filters,
  onFiltersChange,
  categories,
  slotOptions,
  sortOptions,
  defaultSort,
  searchLabel,
  categoryLabels
}: {
  query: string
  onQueryChange: (value: string, immediately?: boolean) => void
  filters: AppStoreFilters
  onFiltersChange: FiltersChange
  categories: FilterOption[]
  /** App slot counts to offer, as strings. With none, there's no size select. */
  slotOptions: string[]
  /** Orders to offer. With none, there's no sort select. */
  sortOptions: readonly FilterOption[]
  defaultSort?: string
  /** The search field's placeholder and name. */
  searchLabel?: string
  /** The category select's name, and its option for every category. */
  categoryLabels?: { name: string; all: string }
}) {
  const t = useTranslations("kumo.appstore")
  const tCommon = useTranslations("kumo.common")
  const categoryText = categoryLabels ?? {
    name: t("category"),
    all: t("allCategories")
  }

  return (
    <FilterBar>
      <FilterSearchField
        query={query}
        onQueryChange={onQueryChange}
        label={searchLabel ?? t("searchPlaceholder")}
      />

      <Select
        aria-label={categoryText.name}
        className={cn(FILTER_BAR_SELECT, "@xl:w-36 @4xl:w-44")}
        value={filters.category ?? ALL}
        onValueChange={(value) =>
          onFiltersChange({
            category: !value || value === ALL ? undefined : String(value)
          })
        }
        renderValue={(value) =>
          categories.find((category) => category.value === value)?.label ??
          categoryText.all
        }
      >
        <Select.Option value={ALL}>{categoryText.all}</Select.Option>
        {categories.map((category) => (
          <Select.Option key={category.value} value={category.value}>
            <span className="flex w-full items-center justify-between gap-4">
              {category.label}
              {category.count ? (
                <span className="text-kumo-subtle tabular-nums">
                  {category.count}
                </span>
              ) : null}
            </span>
          </Select.Option>
        ))}
      </Select>

      {slotOptions.length > 0 && (
        <Select
          aria-label={t("appSlots")}
          className={cn(FILTER_BAR_SELECT, "@xl:w-32 @4xl:w-36")}
          value={filters.slots ?? ALL}
          onValueChange={(value) =>
            onFiltersChange({
              slots: !value || value === ALL ? undefined : String(value)
            })
          }
          renderValue={(value) =>
            value === ALL
              ? t("anySize")
              : t("slotCount", { count: Number(value) })
          }
        >
          <Select.Option value={ALL}>{t("anySize")}</Select.Option>
          {slotOptions.map((count) => (
            <Select.Option key={count} value={count}>
              {t("slotCount", { count: Number(count) })}
            </Select.Option>
          ))}
        </Select>
      )}

      {sortOptions.length > 0 && (
        <Select
          aria-label={tCommon("sortBy")}
          className={cn(FILTER_BAR_SELECT, "@xl:w-40 @4xl:w-52")}
          value={filters.sort ?? defaultSort}
          onValueChange={(value) =>
            onFiltersChange({ sort: value ? String(value) : undefined })
          }
          renderValue={(value) =>
            sortOptions.find((option) => option.value === value)?.label ??
            sortOptions[0].label
          }
        >
          {sortOptions.map((option) => (
            <Select.Option key={option.value} value={option.value}>
              {option.label}
            </Select.Option>
          ))}
        </Select>
      )}
    </FilterBar>
  )
}

function clearTimer(timer: { current: ReturnType<typeof setTimeout> | null }) {
  if (timer.current) clearTimeout(timer.current)
  timer.current = null
}
