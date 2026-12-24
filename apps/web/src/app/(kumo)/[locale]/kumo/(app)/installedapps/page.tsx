"use client"

import { useTranslations } from "next-intl"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useFollowMigrations } from "@/api/installed-apps/hooks/use-follow-migrations"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { withMigrationStatus } from "@/api/installed-apps/migration-status"
import { usePinApp } from "@/api/pinned-apps/hooks/use-pinned-apps"
import { unpinApp } from "@/api/pinned-apps/pinned-apps"
import { queryKeys } from "@/constants/query-keys"
import { ROUTES } from "@/constants/routes"
import { toLoadable } from "../_lib/use-account-apps"
import { useAccountShell } from "../_lib/use-account-shell"
import { useInstanceActions } from "../_lib/use-instance-actions"
import { AppShell } from "../../_components/app-shell"
import { AppStatesPanel } from "../../_components/dev/app-states-panel"
import { InstalledAppsView } from "../../_components/installed/installed-apps-view"

/** Kumo prototype of the installed apps list, on live account data. */
export default function KumoInstalledAppsPage() {
  const tk = useTranslations("kumo.installed")
  const { shell, cylosSummary, installedApps, pinnedOrder } = useAccountShell({
    watchVmControl: true
  })
  useFollowMigrations(cylosSummary.data)
  const runAction = useInstanceActions()
  const queryClient = useQueryClient()
  const pinMutation = usePinApp()
  const unpinMutation = useMutation({ mutationFn: unpinApp })

  const cylosById = new Map(
    (cylosSummary.data ?? []).map((cylo) => [cylo.id, cylo])
  )
  const apps = (installedApps.data ?? []).map((app) =>
    withMigrationStatus(app, cylosById.get(app.cylo_id))
  )

  const togglePin = async (app: InstalledApp, pin: boolean) => {
    if (pin) {
      await pinMutation.mutateAsync({
        app_instance_id: app.id,
        cylo_id: app.cylo_id
      })
      return
    }
    await unpinMutation.mutateAsync(app.id)
    await queryClient.invalidateQueries({
      queryKey: queryKeys.pinnedApps.byCylo(app.cylo_id)
    })
  }

  return (
    <AppShell
      width="wide"
      title={tk("title")}
      currentDesignHref={ROUTES.INSTALLED_APPS}
      {...shell}
    >
      <InstalledAppsView
        apps={toLoadable(installedApps, () => apps)}
        cylos={toLoadable(cylosSummary, (data) => data ?? [])}
        pinned={pinnedOrder}
        onAction={runAction}
        onTogglePin={togglePin}
      />

      {/* Development server only. */}
      <AppStatesPanel apps={apps} />
    </AppShell>
  )
}
