import { apiDelete, apiGet, apiPost } from "@/api/client"

/* -------------------------------------------------------------------------- */
/*  Plans, runs and recovery points (cylo-api AppboxBackupsController)         */
/* -------------------------------------------------------------------------- */

export interface BackupSettings {
  frequency: "hourly" | "daily" | "weekly"
  /** "HH:MM"; hourly plans use only the minutes. */
  time: string
  /** 1 = Monday … 7 = Sunday, for weekly plans. */
  weekday: number
  timezone: string
  keep_daily: number
  keep_weekly: number
  keep_monthly: number
  retention_mode: "appbox" | "server"
}

export interface BackupPlan {
  id: string
  name: string
  destination_kind: "appbox" | "external"
  destination_cylo_id: number | null
  repository_url: string | null
  settings: BackupSettings
  paused: boolean
  removed_at: string | null
  created_at: string
}

export type BackupRunState =
  | "queued"
  | "capturing"
  | "uploading"
  | "verifying"
  | "complete"
  | "failed"
  | "skipped"
  | "unknown"

export const ACTIVE_RUN_STATES: readonly BackupRunState[] = [
  "queued",
  "capturing",
  "uploading",
  "verifying"
]

export interface BackupRun {
  id: string
  plan_id: string
  destination_name: string
  state: BackupRunState
  snapshot_id: string | null
  expired_at: string | null
  error_code: string | null
  created_at: string
  finished_at: string | null
}

/** An app captured in a recovery point. */
export interface RecoveryPointApp {
  /** The app instance id, the same id it has while installed. */
  id: number
  /** Its folder under /private/apps; null when the backup didn't record one. */
  domain: string | null
  /** The app's catalogue name, e.g. "Plex". */
  name: string | null
  type: "docker" | "vm" | null
  /** The same instance is still installed on the Appbox. */
  installed: boolean
}

export interface RecoveryPoint {
  id: string
  plan_id: string
  snapshot_id: string | null
  destination_name: string
  created_at: string
  finished_at: string | null
  /** null when the recovery point's app list couldn't be read. */
  apps: RecoveryPointApp[] | null
}

/* -------------------------------------------------------------------------- */
/*  Restore                                                                    */
/* -------------------------------------------------------------------------- */

export type RestoreMode = "files" | "app" | "full"

export type RestoreState =
  | "staging"
  | "ready"
  | "restoring"
  | "checking"
  | "complete"
  | "failed"
  | "unknown"

/** States in which the restore is still running on the host. */
export const RUNNING_RESTORE_STATES: readonly RestoreState[] = [
  "staging",
  "ready",
  "restoring",
  "checking"
]

export interface BackupRestore {
  id: string
  run_id: string
  plan_id: string | null
  mode: RestoreMode
  selection: { paths?: string[]; instance_ids?: number[] }
  state: RestoreState
  error_code: string | null
  /** While running: the host's last report. */
  progress: {
    phase: string
    at: string
    bytes_done?: number
    bytes_total?: number
  } | null
  /** Once finished: what the host reported. Every field is optional. */
  result: {
    /** Where restored files went, e.g. "/home/storage/Restored/2026-12-20 03.00". */
    folder?: string
    rolled_back?: boolean
  } | null
  created_at: string
  updated_at: string | null
  finished_at: string | null
  /** The recovery point's time. */
  run_created_at: string | null
}

export interface RestoreList {
  /** The running restore, or one in `unknown` that blocks new ones. */
  active: BackupRestore | null
  /** The last 50, newest first. */
  restores: BackupRestore[]
}

export interface SnapshotEntry {
  name: string
  type: "dir" | "file"
  size: number | null
  mtime: string | null
  /** Top level only: the full path of Home or the app's folder. */
  path?: string
  /** Top level only: the app the folder belongs to. */
  app_id?: number
}

export type SnapshotListing =
  | { path: string; pending: true }
  | { path: string; error_code: string }
  | { path: string; entries: SnapshotEntry[]; truncated: boolean }

export interface BackupsOverview {
  plans: BackupPlan[]
  history: BackupRun[]
  recovery_points: RecoveryPoint[]
}

export interface BackupPlanInput {
  name: string
  destination_kind: "appbox"
  destination_cylo_id: number
  settings: BackupSettings
}

export type BackupPlanUpdate = Partial<
  Pick<BackupPlan, "name" | "settings" | "paused">
>

export type RestoreRequest =
  | { run_id: string; mode: "files"; selection: { paths: string[] } }
  | {
      run_id: string
      mode: "app"
      selection: { instance_ids: number[] }
      confirm: string
    }
  | {
      run_id: string
      mode: "full"
      selection: Record<string, never>
      confirm: string
    }

export const defaultBackupSettings = (timezone = "UTC"): BackupSettings => ({
  frequency: "daily",
  time: "03:00",
  weekday: 1,
  timezone,
  keep_daily: 7,
  keep_weekly: 4,
  keep_monthly: 3,
  retention_mode: "appbox"
})

const path = (cyloId: number) => `cylos/${cyloId}/backups`

export const getBackups = (cyloId: number) =>
  apiGet<BackupsOverview>(path(cyloId))

export const createBackupPlan = (cyloId: number, input: BackupPlanInput) =>
  apiPost<{ id: string; preparing: boolean }>(path(cyloId), input)

export const updateBackupPlan = (
  cyloId: number,
  planId: string,
  input: BackupPlanUpdate
) => apiPost<{ saved: true }>(`${path(cyloId)}/${planId}`, input)

export const removeBackupPlan = (cyloId: number, planId: string) =>
  apiDelete<{ removed: true; backups_preserved: true }>(
    `${path(cyloId)}/${planId}`
  )

export const runBackup = (cyloId: number, planId: string) =>
  apiPost<{ capture_id: string | null }>(`${path(cyloId)}/${planId}/run`, {})

export const listSnapshotFiles = (cyloId: number, runId: string, dir: string) =>
  apiGet<SnapshotListing>(`${path(cyloId)}/runs/${runId}/files`, {
    params: { path: dir }
  })

export const getRestores = (cyloId: number) =>
  apiGet<RestoreList>(`${path(cyloId)}/restores`)

export const startRestore = (cyloId: number, input: RestoreRequest) =>
  apiPost<BackupRestore>(`${path(cyloId)}/restores`, input)

export const getRestore = (cyloId: number, restoreId: string) =>
  apiGet<BackupRestore>(`${path(cyloId)}/restores/${restoreId}`)
