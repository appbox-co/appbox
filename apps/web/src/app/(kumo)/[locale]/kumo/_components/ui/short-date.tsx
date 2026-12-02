"use client"

import { useFormatter, useLocale } from "next-intl"
import { Tooltip } from "@cloudflare/kumo"

/**
 * How long ago, or how far ahead, a time is, in the page's language: "5
 * minutes ago", "in 2 hours", "3 months ago". Every Kumo page says it this
 * way. Empty for a time that cannot be read.
 */
export function useRelativeTime() {
  const format = useFormatter()
  return (value: string | number | Date) => {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
      ? ""
      : format.relativeTime(date, Date.now())
  }
}

/**
 * A date from the API. Version dates come without a zone
 * ("2026-11-20 21:35:20.427703"), which browsers read as local time; the
 * API's clock is UTC, so those are read as UTC.
 */
export function apiDate(value: string) {
  const zoneless = value.match(
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(\.\d{1,3})?\d*$/
  )
  return new Date(
    zoneless ? `${zoneless[1]}T${zoneless[2]}${zoneless[3] ?? ""}Z` : value
  )
}

/**
 * A day such as "Nov 20, 2026", in UTC so the server and the browser print
 * the same one; "—" when there is no date.
 */
export function useDayFormat() {
  const locale = useLocale()
  return (value: string | null | undefined) => {
    const date = value ? apiDate(value) : null
    if (!date || Number.isNaN(date.getTime())) return "—"
    return date.toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    })
  }
}

/** A date in short form; how long ago that was shows on hover. */
export function ShortDate({ value }: { value: string }) {
  const locale = useLocale()
  const relativeTime = useRelativeTime()
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return <span className="text-kumo-subtle">—</span>
  }

  return (
    <Tooltip
      content={relativeTime(date)}
      render={
        <time
          dateTime={value}
          className="whitespace-nowrap text-kumo-subtle"
          suppressHydrationWarning
        />
      }
    >
      {date.toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric"
      })}
    </Tooltip>
  )
}
