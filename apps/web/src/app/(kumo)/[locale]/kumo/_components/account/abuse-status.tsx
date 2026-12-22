import { useTranslations } from "next-intl"
import { Badge } from "@cloudflare/kumo"
import { ABUSE_STATUS_LABELS } from "@/api/account/account"

/** Kumo's dot badges only come in success, warning, error and neutral. */
type Tone = "success" | "warning" | "error" | "neutral"

/** Where a report stands, in four broad groups: one per badge tone. */
export type AbuseGroup = "waiting" | "open" | "resolved" | "closed"

/** The groups, in the order they need attention. */
export const ABUSE_GROUPS: { value: AbuseGroup; tone: Tone }[] = [
  { value: "waiting", tone: "error" },
  { value: "open", tone: "warning" },
  { value: "resolved", tone: "success" },
  { value: "closed", tone: "neutral" }
]

/**
 * Each backend status code's group: the tone the current design's badge gives
 * it (error, pending, success, neutral), unchanged.
 */
const GROUP_BY_CODE: Record<number, AbuseGroup> = {
  [-1]: "open",
  0: "resolved",
  1: "waiting",
  2: "resolved",
  3: "resolved",
  4: "closed",
  5: "open",
  6: "open",
  7: "open",
  8: "resolved",
  9: "open",
  10: "open",
  11: "open",
  12: "closed"
}

export function abuseGroup(status: string, statusCode: number): AbuseGroup {
  return (
    GROUP_BY_CODE[statusCode] ??
    (status.toLowerCase().includes("waiting") ? "open" : "closed")
  )
}

const toneOf = (group: AbuseGroup): Tone =>
  ABUSE_GROUPS.find((entry) => entry.value === group)?.tone ?? "neutral"

/** The message key for a status code. */
export const abuseCodeKey = (statusCode: number) =>
  statusCode === -1 ? "codeNew" : `code${statusCode}`

/**
 * A status in the page's language. The labels are sentences with the outcome
 * in brackets, such as "Closed by user (files deleted)", so the two parts have
 * messages of their own for where only the first fits, such as a badge. A
 * status without a known label is shown as it came.
 */
export function useAbuseStatusText() {
  const t = useTranslations("kumo.account")
  return (status: string, statusCode: number) => {
    if (ABUSE_STATUS_LABELS[statusCode] !== status) {
      return { full: status, label: status, detail: null }
    }
    const key = abuseCodeKey(statusCode)
    const full = t(`abuseStatus.${key}`)
    if (!t.has(`abuseStatusDetail.${key}`)) {
      return { full, label: full, detail: null }
    }
    return {
      full,
      label: t(`abuseStatusShort.${key}`),
      detail: t(`abuseStatusDetail.${key}`)
    }
  }
}

/** A report's status as a badge: the first part of its label, in its group's tone. */
export function AbuseStatusBadge({
  status,
  statusCode
}: {
  status: string
  statusCode: number
}) {
  const text = useAbuseStatusText()(status, statusCode)

  return (
    // The full sentence stays available on hover.
    <span title={text.full} className="inline-flex max-w-full">
      <Badge
        variant={toneOf(abuseGroup(status, statusCode))}
        appearance="dot"
        className="shrink-0"
      >
        {text.label}
      </Badge>
    </span>
  )
}

/** One of the four groups as a badge, for filters and counts. */
export function AbuseGroupBadge({ group }: { group: AbuseGroup }) {
  const t = useTranslations("kumo.account")
  return (
    <Badge variant={toneOf(group)} appearance="dot">
      {t(`abuseGroup.${group}`)}
    </Badge>
  )
}
