"use client"

import { useLocale, useTranslations } from "next-intl"
import { Tooltip } from "@cloudflare/kumo"
import { useRelativeTime } from "../ui/short-date"

/**
 * A date and time, as the current table shows them; how long ago (or how far
 * ahead) that is shows on hover. "Never" where there is none.
 */
export function When({ value }: { value: string | null }) {
  const t = useTranslations("account.apiKeys")
  const locale = useLocale()
  const relativeTime = useRelativeTime()
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) {
    return <span className="text-kumo-subtle">{t("never")}</span>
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
