import type { CyloDiskQuota } from "@/api/cylos/cylos"

/**
 * Apps and files, and backups kept on this Appbox, when the host has measured
 * them. ws-gateway leaves the fields out when the measurement is stale, so
 * their absence means total usage only.
 */
export function backupStorageBreakdown(quota?: CyloDiskQuota) {
  if (
    typeof quota?.backup_used_gb !== "number" ||
    typeof quota.apps_files_used_gb !== "number"
  )
    return null
  return {
    backup: quota.backup_used_gb,
    normal: quota.apps_files_used_gb,
    temporary: quota.backup_temporary_gb ?? 0
  }
}
