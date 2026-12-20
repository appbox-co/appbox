import type { BackupRunState, RestoreState } from "@/api/backups/backups"

/**
 * PostgreSQL sends timestamps as "2026-12-20 03:00:12.5+00". Make them ISO
 * so every browser parses them.
 */
export function parseApiDate(value: string): Date {
  const iso = value
    .trim()
    .replace(" ", "T")
    .replace(/([+-]\d{2})$/, "$1:00")
  return new Date(iso)
}

/**
 * The folder under storage that restored files go to, named after the
 * recovery point's time in UTC (as the host names it): "Restored/2026-12-20 03.00".
 */
export function restoredFolder(createdAt: string): string {
  const d = parseApiDate(createdAt)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `Restored/${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())}`
}

/**
 * A folder the host reported, as the customer sees it: "/home/storage/x"
 * becomes "storage/x".
 */
export function customerPath(folder: string): string {
  return folder.replace(/^\/home\//, "")
}

/** An app from a recovery point, for display. */
export function appLabel(app: {
  id: number
  name: string | null
  domain: string | null
}): string {
  return app.name ?? app.domain ?? `#${app.id}`
}

const tones = {
  good: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  busy: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  bad: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
  quiet: ""
}

export function runStateClass(state: BackupRunState) {
  switch (state) {
    case "complete":
      return tones.good
    case "failed":
      return tones.bad
    case "unknown":
    case "skipped":
      return tones.warn
    default:
      return tones.busy
  }
}

export function restoreStateClass(state: RestoreState) {
  switch (state) {
    case "complete":
      return tones.good
    case "failed":
      return tones.bad
    case "unknown":
      return tones.warn
    default:
      return tones.busy
  }
}

/** Backup run error codes that have their own message under `runErrors`. */
export const RUN_ERROR_CODES = [
  "overlapping_operation",
  "dispatch_uncertain"
] as const

/** Restore error codes that have their own message under `restore.errors`. */
export const RESTORE_ERROR_CODES = [
  "insufficient_space",
  "dispatch_failed",
  "restore_health_check_failed"
] as const

export function isOneOf<T extends string>(
  list: readonly T[],
  code: string | null | undefined
): code is T {
  return (list as readonly string[]).includes(code ?? "")
}
