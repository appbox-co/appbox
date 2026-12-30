"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from "@tanstack/react-query"
import { toast } from "sonner"
import { queryKeys } from "@/constants/query-keys"
import type { JobProgressData } from "@/lib/websocket/types"
import { useAuth } from "@/providers/auth-provider"
import {
  boostInstance,
  freezeApp,
  getInstalledApp,
  getInstalledApps,
  getInstalledAppVncInfo,
  restartApp,
  revealInstalledAppCustomField,
  startApp,
  stopApp,
  switchVersion,
  unfreezeApp,
  uninstallApp,
  updateApp,
  type InstalledApp,
  type InstalledAppVncInfo
} from "../installed-apps"

/* -------------------------------------------------------------------------- */
/*  Queries                                                                    */
/* -------------------------------------------------------------------------- */

interface InstalledAppsQueryOptions {
  /**
   * Refetch every 5 seconds while the result holds a Windows VM with
   * pre-shutdown protection. A power request from inside Windows starts
   * without a panel action, so screens that show VM power controls pass this
   * to see the request begin and end.
   */
  watchVmControl?: boolean
  enabled?: boolean
}

const VM_CONTROL_REFETCH_MS = 5000

function isPreshutdownVm(app: InstalledApp) {
  return app.app_type === "vm" && app.windows_preshutdown_enabled === true
}

export function useInstalledApps(
  cyloId?: number,
  userIdOverride?: number,
  { watchVmControl = false, enabled = true }: InstalledAppsQueryOptions = {}
) {
  const { user } = useAuth()
  return useQuery({
    queryKey: cyloId
      ? queryKeys.installedApps.byCylo(cyloId)
      : queryKeys.installedApps.all,
    queryFn: () => getInstalledApps(cyloId, userIdOverride ?? user.id),
    enabled,
    refetchInterval: watchVmControl
      ? (query) =>
          query.state.data?.some(isPreshutdownVm)
            ? VM_CONTROL_REFETCH_MS
            : false
      : undefined
  })
}

export function useInstalledApp(
  id: number,
  { watchVmControl = false }: InstalledAppsQueryOptions = {}
) {
  return useQuery({
    queryKey: queryKeys.installedApps.detail(id),
    queryFn: () => getInstalledApp(id),
    enabled: id > 0,
    refetchInterval: watchVmControl
      ? (query) =>
          query.state.data && isPreshutdownVm(query.state.data)
            ? VM_CONTROL_REFETCH_MS
            : false
      : undefined
  })
}

export function useInstalledAppVncInfo(
  serverName: string,
  id: number,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.installedApps.vnc(id),
    queryFn: () => getInstalledAppVncInfo(serverName, id),
    enabled: enabled && !!serverName && id > 0
  })
}

export function useRevealInstalledAppCustomField(id: number) {
  return useMutation({
    mutationFn: ({ fieldId }: { fieldId: number }) =>
      revealInstalledAppCustomField(id, fieldId)
  })
}

/** Reads live job progress for a specific app instance (WS-populated, never fetched). */
export function useAppJob(instanceId: number) {
  return useQuery<JobProgressData>({
    queryKey: queryKeys.jobs.byInstance(instanceId),
    queryFn: () => Promise.reject(new Error("ws-only")),
    enabled: false
  })
}

/* -------------------------------------------------------------------------- */
/*  Mutations                                                                  */
/* -------------------------------------------------------------------------- */

function getMutationErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  return fallback
}

function invalidateInstalledAppLifecycleQueries(
  queryClient: QueryClient,
  id: number
) {
  const detailCached = queryClient.getQueryData<InstalledApp>(
    queryKeys.installedApps.detail(id)
  )
  const allCached =
    queryClient.getQueryData<InstalledApp[]>(queryKeys.installedApps.all) ?? []
  const fromAll = allCached.find((app) => app.id === id)
  const cyloId = detailCached?.cylo_id ?? fromAll?.cylo_id

  queryClient.invalidateQueries({
    queryKey: queryKeys.installedApps.detail(id)
  })
  queryClient.invalidateQueries({
    queryKey: queryKeys.installedApps.all
  })
  queryClient.invalidateQueries({ queryKey: queryKeys.cylos.all })

  if (cyloId) {
    queryClient.invalidateQueries({
      queryKey: queryKeys.installedApps.byCylo(cyloId)
    })
    queryClient.invalidateQueries({
      queryKey: queryKeys.cylos.detail(cyloId)
    })
  }
}

export function useStartApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => startApp(id),
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Failed to start app."))
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
    }
  })
}

export function useStopApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => stopApp(id),
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Failed to stop app."))
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
    }
  })
}

export function useRestartApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => restartApp(id),
    onError: (error) => {
      toast.error(getMutationErrorMessage(error, "Failed to restart app."))
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
    }
  })
}

export function useUpdateApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, versionId }: { id: number; versionId: number }) =>
      updateApp(id, versionId),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
    }
  })
}

export function useUninstallApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => uninstallApp(id),
    onSuccess: (_data, id) => {
      const detailCached = queryClient.getQueryData<InstalledApp>(
        queryKeys.installedApps.detail(id)
      )
      const allCached =
        queryClient.getQueryData<InstalledApp[]>(queryKeys.installedApps.all) ??
        []
      const fromAll = allCached.find((app) => app.id === id)
      const cyloId = detailCached?.cylo_id ?? fromAll?.cylo_id

      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.cylos.all
      })

      if (cyloId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.installedApps.byCylo(cyloId)
        })
        queryClient.invalidateQueries({
          queryKey: queryKeys.cylos.detail(cyloId)
        })
      }
    }
  })
}

export function useSwitchVersion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, versionId }: { id: number; versionId: number }) =>
      switchVersion(id, versionId),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(id)
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.all
      })
    }
  })
}

export function useFreezeApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => freezeApp(id),
    onSettled: (_data, _error, id) => {
      invalidateInstalledAppLifecycleQueries(queryClient, id)
    }
  })
}

export function useUnfreezeApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => unfreezeApp(id),
    onSettled: (_data, _error, id) => {
      invalidateInstalledAppLifecycleQueries(queryClient, id)
    }
  })
}

export function useBoostApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, boostSlots }: { id: number; boostSlots: number }) =>
      boostInstance(id, boostSlots),
    onMutate: ({ id }) => {
      if (typeof window !== "undefined") {
        sessionStorage.setItem(`appBoostMutation:${id}`, String(Date.now()))
      }
    },
    onSettled: (_data, _error, { id }) => {
      invalidateInstalledAppLifecycleQueries(queryClient, id)
    }
  })
}

export type { InstalledApp, InstalledAppVncInfo, JobProgressData }
