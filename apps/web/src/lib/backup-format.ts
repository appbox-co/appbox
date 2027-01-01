import type {
  BackupRunState,
  RestoreMode,
  RestoreState
} from "@/api/backups/backups"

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
 * recovery point's time in UTC as the host names it: "Restored/2026-12-20 03.00".
 * Inside it, files keep their place: storage/..., apps/<domain>/...
 */
export function restoredFolder(createdAt: string): string {
  const d = parseApiDate(createdAt)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `Restored/${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())}`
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
  "dispatch_failed",
  "destination_full",
  "destination_too_small",
  "destination_space_limit",
  "selection_incomplete"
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

/** The steps a restore of each kind goes through, in order. */
export const RESTORE_STEPS: Record<RestoreMode, RestoreState[]> = {
  files: ["staging", "complete"],
  app: ["staging", "ready", "restoring", "checking", "complete"],
  full: ["staging", "ready", "restoring", "checking", "complete"]
}

/** The API takes at most this many paths in one files restore. */
export const MAX_RESTORE_PATHS = 100

/** The API takes at most this many apps and folders in one schedule. */
export const MAX_SELECTED = 100

/* Paths in a recovery point, as the file listing names them. */

/** The top level: Home and each VM's folder. */
export const SNAPSHOT_TOP = "/"
export const SNAPSHOT_HOME = "/home"
/** VMs' folders are under this, one per app domain. */
export const SNAPSHOT_VM_APPS = "/private/apps/"

export const joinPath = (dir: string, name: string) =>
  `${dir.replace(/\/$/, "")}/${name}`

/** `path` is `parent` or inside it. */
export const isWithin = (path: string, parent: string) =>
  path === parent || path.startsWith(`${parent}/`)

/** Ticks or unticks `path`. A folder replaces anything ticked inside it. */
export function toggleSelection(
  selected: string[],
  path: string,
  on: boolean
): string[] {
  return on
    ? [...selected.filter((s) => !isWithin(s, path)), path]
    : selected.filter((s) => s !== path)
}
