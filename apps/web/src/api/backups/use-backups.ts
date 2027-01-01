"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ApiError } from "@/api/client"
import { queryKeys } from "@/constants/query-keys"
import {
  ACTIVE_RUN_STATES,
  createBackupPlan,
  deleteBackups,
  getBackups,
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

export function useBackups(cyloId: number) {
  return useQuery({
    queryKey: queryKeys.backups.byCylo(cyloId),
    queryFn: () => getBackups(cyloId),
    retry: retryServerErrors,
    // Poll closely only while the host makes or deletes backups.
    refetchInterval: (query) =>
      query.state.data?.history.some((r) =>
        ACTIVE_RUN_STATES.includes(r.state)
      ) ||
      query.state.data?.removed_schedules?.some((s) => s.state === "deleting")
        ? 10_000
        : 60_000
  })
}

function useInvalidate(cyloId: number) {
  const client = useQueryClient()
  return (key: "byCylo" | "restores") =>
    client.invalidateQueries({
      queryKey: queryKeys.backups[key](cyloId),
      exact: true
    })
}

export function useCreateBackupPlan(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (input: BackupPlanInput) => createBackupPlan(cyloId, input),
    onSettled: () => invalidate("byCylo")
  })
}

export function useUpdateBackupPlan(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (vars: { planId: string; input: BackupPlanUpdate }) =>
      updateBackupPlan(cyloId, vars.planId, vars.input),
    onSettled: () => invalidate("byCylo")
  })
}

export function useRemoveBackupPlan(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (planId: string) => removeBackupPlan(cyloId, planId),
    onSettled: () => invalidate("byCylo")
  })
}

export function useDeleteBackups(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (planId: string) => deleteBackups(cyloId, planId),
    onSettled: () => invalidate("byCylo")
  })
}

export function useRunBackup(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (planId: string) => runBackup(cyloId, planId),
    onSettled: () => invalidate("byCylo")
  })
}

/**
 * One folder of a recovery point; "/" also lists its apps. The API answers
 * `pending` while the host lists a folder, so poll until the entries arrive.
 */
export function useSnapshotFiles(cyloId: number, runId: string, path: string) {
  return useQuery({
    queryKey: queryKeys.backups.files(cyloId, runId, path),
    queryFn: () => listSnapshotFiles(cyloId, runId, path),
    retry: retryServerErrors,
    // The API caches a listing for an hour.
    staleTime: 5 * 60_000,
    refetchInterval: (query) =>
      query.state.data && "pending" in query.state.data ? 2_000 : false
  })
}

/** The Appbox's restores, polled closely while one runs. */
export function useRestores(cyloId: number) {
  return useQuery({
    queryKey: queryKeys.backups.restores(cyloId),
    queryFn: () => getRestores(cyloId),
    retry: retryServerErrors,
    refetchInterval: (query) => {
      const active = query.state.data?.active
      return active && RUNNING_RESTORE_STATES.includes(active.state)
        ? 3_000
        : 15_000
    }
  })
}

export function useStartRestore(cyloId: number) {
  const invalidate = useInvalidate(cyloId)
  return useMutation({
    mutationFn: (input: RestoreRequest) => startRestore(cyloId, input),
    onSettled: () => invalidate("restores")
  })
}
