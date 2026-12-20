"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ApiError } from "@/api/client"
import { queryKeys } from "@/constants/query-keys"
import {
  createBackupPlan,
  getBackups,
  getRestore,
  getRestores,
  listSnapshotFiles,
  removeBackupPlan,
  runBackup,
  RUNNING_RESTORE_STATES,
  startRestore,
  updateBackupPlan,
  type BackupPlanInput,
  type BackupPlanUpdate,
  type RestoreRequest
} from "./backups"

/** A refusal (4xx) won't change on a retry. */
const retryServerErrors = (failureCount: number, error: Error) =>
  !(error instanceof ApiError && error.status < 500) && failureCount < 2

export function useBackups(cyloId: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.backups.byCylo(cyloId),
    queryFn: () => getBackups(cyloId),
    enabled,
    retry: retryServerErrors,
    // Runs move through their states on the host; keep history current.
    refetchInterval: enabled ? 10_000 : false
  })
}

function useInvalidateBackups(cyloId: number) {
  const client = useQueryClient()
  return () =>
    client.invalidateQueries({
      queryKey: queryKeys.backups.byCylo(cyloId),
      exact: true
    })
}

export function useCreateBackupPlan(cyloId: number) {
  const invalidate = useInvalidateBackups(cyloId)
  return useMutation({
    mutationFn: (input: BackupPlanInput) => createBackupPlan(cyloId, input),
    onSettled: invalidate
  })
}

export function useUpdateBackupPlan(cyloId: number) {
  const invalidate = useInvalidateBackups(cyloId)
  return useMutation({
    mutationFn: (vars: { planId: string; input: BackupPlanUpdate }) =>
      updateBackupPlan(cyloId, vars.planId, vars.input),
    onSettled: invalidate
  })
}

export function useRemoveBackupPlan(cyloId: number) {
  const invalidate = useInvalidateBackups(cyloId)
  return useMutation({
    mutationFn: (planId: string) => removeBackupPlan(cyloId, planId),
    onSettled: invalidate
  })
}

export function useRunBackup(cyloId: number) {
  const invalidate = useInvalidateBackups(cyloId)
  return useMutation({
    mutationFn: (planId: string) => runBackup(cyloId, planId),
    onSettled: invalidate
  })
}

/**
 * One folder of a recovery point. The API answers `pending` while the host
 * lists it, so poll until the entries arrive.
 */
export function useSnapshotFiles(
  cyloId: number,
  runId: string,
  path: string | null
) {
  return useQuery({
    queryKey: queryKeys.backups.files(cyloId, runId, path ?? ""),
    queryFn: () => listSnapshotFiles(cyloId, runId, path!),
    enabled: path !== null,
    retry: retryServerErrors,
    // The API caches a listing for an hour.
    staleTime: 5 * 60_000,
    refetchInterval: (query) =>
      query.state.data && "pending" in query.state.data ? 2_000 : false
  })
}

/** The Appbox's restores. useRestore follows a running one closely. */
export function useRestores(cyloId: number) {
  return useQuery({
    queryKey: queryKeys.backups.restores(cyloId),
    queryFn: () => getRestores(cyloId),
    retry: retryServerErrors,
    refetchInterval: 15_000
  })
}

function useInvalidateAfterRestore(cyloId: number) {
  const client = useQueryClient()
  return () => {
    // Exact keys: a prefix match would refetch this restore and loop.
    client.invalidateQueries({
      queryKey: queryKeys.backups.byCylo(cyloId),
      exact: true
    })
    client.invalidateQueries({
      queryKey: queryKeys.backups.restores(cyloId),
      exact: true
    })
    // Apps were stopped and started, and files changed.
    client.invalidateQueries({
      queryKey: queryKeys.installedApps.byCylo(cyloId)
    })
    client.invalidateQueries({ queryKey: queryKeys.cylos.quota(cyloId) })
  }
}

export function useStartRestore(cyloId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: RestoreRequest) => startRestore(cyloId, input),
    onSuccess: (restore) =>
      client.setQueryData(
        queryKeys.backups.restore(cyloId, restore.id),
        restore
      ),
    onSettled: () =>
      client.invalidateQueries({
        queryKey: queryKeys.backups.restores(cyloId),
        exact: true
      })
  })
}

/** One restore, polled until it reaches complete, failed or unknown. */
export function useRestore(cyloId: number, restoreId: string | null) {
  const invalidate = useInvalidateAfterRestore(cyloId)
  return useQuery({
    queryKey: queryKeys.backups.restore(cyloId, restoreId ?? ""),
    queryFn: async () => {
      const restore = await getRestore(cyloId, restoreId!)
      if (!RUNNING_RESTORE_STATES.includes(restore.state)) invalidate()
      return restore
    },
    enabled: restoreId !== null,
    retry: retryServerErrors,
    refetchInterval: (query) =>
      !query.state.data ||
      RUNNING_RESTORE_STATES.includes(query.state.data.state)
        ? 3_000
        : false
  })
}
