"use client"

import { useFormatter } from "next-intl"

/** "October 22, 2026", in the page's language, set small in capitals. */
export function LongDate({ date }: { date: string }) {
  const format = useFormatter()
  return (
    <time dateTime={date} className="ks-mono">
      {format.dateTime(new Date(date), {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
      })}
    </time>
  )
}
