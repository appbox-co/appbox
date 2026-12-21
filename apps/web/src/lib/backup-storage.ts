import type { CyloDiskQuota } from "@/api/cylos/cylos"

/**
 * Apps and files, and backups kept on this Appbox, when the host has measured
 * them. ws-gateway leaves the fields out when the measurement is stale, so
 * their absence means total usage only. An Appbox that keeps no backups shows
 * total usage only too.
 */
export function backupStorageBreakdown(
  quota?: CyloDiskQuota
): BackupStorageParts | null {
  if (
    typeof quota?.backup_used_gb !== "number" ||
    typeof quota.apps_files_used_gb !== "number"
  )
    return null
  const backup = toHundredths(quota.backup_used_gb)
  if (backup <= 0) return null
  return {
    backup,
    normal: toHundredths(quota.apps_files_used_gb),
    temporary: toHundredths(quota.backup_temporary_gb ?? 0)
  }
}

/** GB, each to two decimals as the host rounds the total. */
export interface BackupStorageParts {
  backup: number
  normal: number
  temporary: number
}

// The host subtracts backups from a rounded total, which leaves float noise.
const toHundredths = (gb: number) => Math.round(gb * 100) / 100
