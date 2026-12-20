"use client"

import { useLocale } from "next-intl"
import { Tooltip } from "@cloudflare/kumo"
import { useRelativeTime } from "../ui/short-date"

/**
 * A date and time, as the current table shows them; how long ago (or how far
 * ahead) that is shows on hover. `never` where there is none, in the
 * caller's words: "never expires" and "never used" differ in some languages.
 */
export function When({
  value,
  never
}: {
  value: string | null
  never: string
}) {
  const locale = useLocale()
  const relativeTime = useRelativeTime()
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) {
    return <span className="text-kumo-subtle">{never}</span>
  }

  return (
    <Tooltip
      content={relativeTime(date)}
      render={
        <time
          dateTime={value ?? undefined}
          className="whitespace-nowrap text-kumo-subtle tabular-nums"
          suppressHydrationWarning
        />
      }
    >
      {new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short"
      }).format(date)}
    </Tooltip>
  )
}
