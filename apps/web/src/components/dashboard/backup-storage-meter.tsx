"use client"

import { useTranslations } from "next-intl"
import type { CyloDiskQuota } from "@/api/cylos/cylos"
import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { backupStorageBreakdown } from "@/lib/backup-storage"
import { cn, formatStorageGB } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

/** Colour of the backups part of the meter and the storage chart. */
export const BACKUP_STORAGE_COLOR = "#8b5cf6"

/**
 * The storage bar, split into apps and files and backups kept on this
 * Appbox when the host has measured them. Otherwise one bar for the total.
 */
export function BackupStorageMeter({
  quota,
  used,
  total,
  barClassName
}: {
  quota?: CyloDiskQuota
  used: number
  total: number
  /** Colour of the apps and files part (or of the whole bar). */
  barClassName: string
}) {
  const t = useTranslations("appboxmanager.backups.storage")
  const { isAdmin } = useAuth()
  const parts = isNextLaunchWeekEnabled("appbox_backups", isAdmin)
    ? backupStorageBreakdown(quota)
    : null
  const scale = Math.max(total, used, 1)
  const percent = total > 0 ? Math.min((used / total) * 100, 100) : 0
  return (
    <div className="min-w-0 space-y-1">
      <div
        role="meter"
        aria-label={t("label")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={
          parts
            ? t("breakdownValue", {
                files: formatStorageGB(parts.normal),
                backups: formatStorageGB(parts.backup),
                used: formatStorageGB(used),
                total: formatStorageGB(total)
              })
            : t("totalValue", {
                used: formatStorageGB(used),
                total: formatStorageGB(total)
              })
        }
        className="relative flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn("h-full transition-all duration-700", barClassName)}
          style={{ width: `${((parts?.normal ?? used) / scale) * 100}%` }}
        />
        {parts && (
          <div
            className="h-full transition-all duration-700"
            style={{
              width: `${(parts.backup / scale) * 100}%`,
              backgroundColor: BACKUP_STORAGE_COLOR
            }}
          />
        )}
      </div>
      {parts && (
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
          <span>
            {t("appsAndFilesValue", { size: formatStorageGB(parts.normal) })}
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden
              className="inline-block size-1.5 rounded-full"
              style={{ backgroundColor: BACKUP_STORAGE_COLOR }}
            />
            {t("backupsValue", { size: formatStorageGB(parts.backup) })}
          </span>
          {parts.temporary > 0 && (
            <span>
              {t("temporaryValue", {
                size: formatStorageGB(parts.temporary)
              })}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
