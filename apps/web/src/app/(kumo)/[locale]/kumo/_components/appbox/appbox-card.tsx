import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { LayerCard } from "@cloudflare/kumo"
import type { CyloSummary } from "@/api/cylos/cylos"
import { Link } from "@/i18n/routing"
import { formatBytes, formatStorageGB } from "@/lib/utils/format"
import type { CrumbSource } from "../breadcrumb-flow"
import { kumoRoutes } from "../kumo-routes"
import { percentOf } from "../shared"
import { AppStrip, type StripApp } from "../ui/app-strip"
import { AppboxStatusBadges } from "./appbox-status"
import { StorageLegend, StorageMeter } from "./usage-summary"
import { type ServiceUsage } from "./use-appboxes-usage"

function Stat({
  label,
  value,
  suffix,
  hint,
  children
}: {
  label: string
  value: string
  suffix?: string
  hint?: string
  children?: ReactNode
}) {
  return (
    <div className="grid content-start gap-1">
      <dt className="text-sm text-kumo-subtle">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">
        {value}
        {suffix && (
          <span className="text-base font-normal text-kumo-subtle">
            {" "}
            {suffix}
          </span>
        )}
      </dd>
      {children}
      {hint && <dd className="text-sm text-kumo-subtle">{hint}</dd>}
    </div>
  )
}

/** An Appbox at a glance: storage, app slots, 30 days of traffic and its apps. */
export function AppboxCard({
  cylo,
  usage,
  apps = [],
  from,
  prefetch
}: {
  cylo: CyloSummary
  usage?: ServiceUsage
  /** Installed apps, pinned first. Shown as a shortcut strip. */
  apps?: StripApp[]
  /** The page the card is on, for the breadcrumbs of the apps it opens. */
  from?: CrumbSource
  /** False on a public page, where every preload loads the sign-in page. */
  prefetch?: false
}) {
  const t = useTranslations("kumo.appbox")
  const storageUsed = usage?.storageUsedGb ?? cylo.storage_used
  const storagePercent = percentOf(storageUsed, cylo.storage_total)
  const upload = usage?.uploadBytes ?? cylo.upload_used
  const download = usage?.downloadBytes ?? cylo.download_used

  return (
    <LayerCard>
      {/* Wraps, so a name is not squeezed out by its badges on a phone. */}
      <LayerCard.Secondary className="flex-wrap justify-between gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <Link
            href={kumoRoutes.appbox(cylo.id)}
            prefetch={prefetch}
            className="truncate font-medium text-kumo-default no-underline hover:underline"
          >
            {cylo.name}
          </Link>
          <span className="truncate font-mono text-[0.9em] font-normal">
            {cylo.server_name}
          </span>
        </div>
        <AppboxStatusBadges cylo={cylo} />
      </LayerCard.Secondary>

      <LayerCard.Primary className="gap-4">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat
            label={t("storage")}
            value={`${storagePercent}%`}
            hint={t("storageHint", {
              used: formatStorageGB(storageUsed),
              total: formatStorageGB(cylo.storage_total)
            })}
          >
            <dd>
              <StorageMeter
                label={t("storage")}
                used={storageUsed}
                total={cylo.storage_total}
                parts={usage?.storageParts}
              />
            </dd>
            {usage?.storageParts && (
              <dd>
                <StorageLegend parts={usage.storageParts} />
              </dd>
            )}
          </Stat>
          <Stat
            label={t("appSlots")}
            value={String(cylo.app_slots_used)}
            suffix={`/ ${cylo.app_slots_total}`}
          />
          <Stat label={t("upload30Days")} value={formatBytes(upload, 1)} />
          <Stat label={t("download30Days")} value={formatBytes(download, 1)} />
        </dl>

        {apps.length > 0 && (
          <div className="flex items-center gap-3 border-t border-kumo-hairline pt-3">
            <span className="shrink-0 text-kumo-subtle">{t("apps")}</span>
            <AppStrip
              apps={apps}
              label={t("appsOn", { name: cylo.name })}
              from={from}
              prefetch={prefetch}
            />
          </div>
        )}
      </LayerCard.Primary>
    </LayerCard>
  )
}
