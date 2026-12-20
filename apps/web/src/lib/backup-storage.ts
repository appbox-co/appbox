import type { CyloDiskQuota } from "@/api/cylos/cylos"

/** Missing, expired, or incoherent measurements mean total usage only. */
export function backupStorageBreakdown(
  quota?: CyloDiskQuota,
  now = Date.now()
) {
  if (
    !quota ||
    typeof quota.backup_used_gb !== "number" ||
    typeof quota.apps_files_used_gb !== "number" ||
    !quota.backup_measured_at
  )
    return null
  const age = now - Date.parse(quota.backup_measured_at)
  const backup = quota.backup_used_gb
  const normal = quota.apps_files_used_gb
  const temporary = quota.backup_temporary_gb ?? 0
  if (
    ![backup, normal, temporary, quota.used_gb, age].every(Number.isFinite) ||
    age < 0 ||
    age > 300_000 ||
    backup < 0 ||
    normal < 0 ||
    temporary < 0 ||
    temporary > backup ||
    Math.abs(backup + normal - quota.used_gb) > 0.000001
  )
    return null
  return { backup, normal, temporary }
}
