"use client"

import type { CyloDiskQuota } from "@/api/cylos/cylos"
import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { backupStorageBreakdown } from "@/lib/backup-storage"
import { useAuth } from "@/providers/auth-provider"

/** Backups are open to this account: admins before launch, everyone after. */
export function useBackupsEnabled() {
  const { isAdmin } = useAuth()
  return isNextLaunchWeekEnabled("appbox_backups", isAdmin)
}

/**
 * Splits a quota into apps and files and backups, while backups are open to
 * this account. Null when they are not, when the host has not measured them,
 * or when the Appbox keeps no backups.
 */
export function useBackupStorageParts() {
  const enabled = useBackupsEnabled()
  return (quota?: CyloDiskQuota) =>
    enabled ? backupStorageBreakdown(quota) : null
}
