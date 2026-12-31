import type { InstalledApp } from "./installed-apps"

interface CyloMigrationState {
  is_migrating: boolean
  is_copying_live: boolean
}

/**
 * An app as it shows while its Appbox is migrated: "migrating", with nothing
 * to do. During a live migration's copies the apps are still up, so a
 * container app keeps its own status and can be started, stopped and
 * restarted. cylo-api enforces the same rule.
 */
export function withMigrationStatus(
  app: InstalledApp,
  cylo?: CyloMigrationState
): InstalledApp {
  if (!cylo?.is_migrating) return app
  return cylo.is_copying_live && app.app_type !== "vm"
    ? { ...app, power_only: true }
    : { ...app, status: "migrating" }
}
