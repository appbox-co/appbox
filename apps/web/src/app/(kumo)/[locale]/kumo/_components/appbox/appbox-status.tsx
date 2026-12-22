import { useTranslations } from "next-intl"
import { Badge, cn } from "@cloudflare/kumo"
import type { CyloSummary } from "@/api/cylos/cylos"

/** Kumo's dot badges only come in success, warning, error and neutral. */
type Tone = "success" | "warning" | "error" | "neutral"

export interface AppboxStatusFilter {
  value: string
  /** Names it for useAppboxStatusLabel, and under `filterTo` in `kumo.appbox`. */
  labelKey:
    | "online"
    | "offline"
    | "restarting"
    | "installing"
    | "migrating"
    | "throttled"
    | "lowQuota"
    | "suspended"
  tone: Tone
  /** A state the Appbox is in, shown as a dot; otherwise a warning beside it. */
  state: boolean
  test: (cylo: CyloSummary) => boolean
}

const state = (
  value: AppboxStatusFilter["labelKey"],
  tone: Tone
): AppboxStatusFilter => ({
  value,
  labelKey: value,
  tone,
  state: true,
  test: (cylo) => cylo.status === value
})

/** The states and warnings an Appbox can be in, and be filtered by. */
export const APPBOX_STATUS_FILTERS: AppboxStatusFilter[] = [
  state("online", "success"),
  state("offline", "neutral"),
  state("restarting", "warning"),
  state("installing", "warning"),
  {
    ...state("migrating", "warning"),
    test: (cylo) => cylo.is_migrating || cylo.status === "migrating"
  },
  {
    value: "throttled",
    labelKey: "throttled",
    tone: "warning",
    state: false,
    test: (cylo) => cylo.is_throttled
  },
  {
    value: "low-quota",
    labelKey: "lowQuota",
    tone: "error",
    state: false,
    test: (cylo) => cylo.is_low_quota
  },
  state("suspended", "error")
]

/** A state or warning as shown to the customer, worded as on installed apps. */
export function useAppboxStatusLabel() {
  const t = useTranslations("common.status")
  const tKumo = useTranslations("kumo.appbox")
  return ({ labelKey }: AppboxStatusFilter) =>
    labelKey === "lowQuota" ? tKumo("lowOnStorage") : t(labelKey)
}

export function AppboxStatusBadge({ filter }: { filter: AppboxStatusFilter }) {
  const labelOf = useAppboxStatusLabel()
  return (
    <Badge
      variant={filter.tone}
      appearance={filter.state ? "dot" : undefined}
      className="shrink-0"
    >
      {labelOf(filter)}
    </Badge>
  )
}

/** The Appbox's state, then any warnings that apply on top of it. */
export function AppboxStatusBadges({
  cylo,
  className
}: {
  cylo: CyloSummary
  /** Lays the badges out, e.g. in a row or stacked. */
  className?: string
}) {
  const current = APPBOX_STATUS_FILTERS.find(
    (filter) => filter.state && filter.value === cylo.status
  )
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {current ? (
        <AppboxStatusBadge filter={current} />
      ) : (
        <Badge variant="neutral" appearance="dot">
          {cylo.status}
        </Badge>
      )}
      {APPBOX_STATUS_FILTERS.filter(
        (filter) => !filter.state && filter.test(cylo)
      ).map((filter) => (
        <AppboxStatusBadge key={filter.value} filter={filter} />
      ))}
    </span>
  )
}
