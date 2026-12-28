"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, Tooltip } from "@cloudflare/kumo"
import {
  ArrowClockwiseIcon,
  PlayIcon,
  SnowflakeIcon,
  StopIcon,
  type Icon
} from "@phosphor-icons/react"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"

export type InstanceAction =
  "start" | "stop" | "restart" | "freeze" | "unfreeze"

export const INSTANCE_ACTIONS = [
  "start",
  "stop",
  "restart",
  "freeze",
  "unfreeze"
] as const

/** Every status an install can report, in the order the filters list them. */
export const INSTANCE_STATUSES = [
  "online",
  "offline",
  "inactive",
  "restarting",
  "frozen",
  "migrating",
  "installing",
  "updating",
  "deleting"
] as const

/** Statuses during which an install cannot be started, stopped or frozen. */
const TRANSITIONAL = new Set([
  "restarting",
  "migrating",
  "installing",
  "updating",
  "deleting"
])

const ACTION_ICONS: Record<InstanceAction, Icon> = {
  start: PlayIcon,
  stop: StopIcon,
  restart: ArrowClockwiseIcon,
  freeze: SnowflakeIcon,
  unfreeze: PlayIcon
}

function describe(app: InstalledApp) {
  return {
    running: app.status === "online",
    stopped: app.status === "offline" || app.status === "inactive",
    frozen: app.status === "frozen",
    // The API refuses these actions for a failed install too. It isn't in
    // TRANSITIONAL because that set also colours the status badge.
    transitioning: TRANSITIONAL.has(app.status) || app.status === "failed"
  }
}

/** Whether a bulk action applies to this install (same rules as the older design). */
export function canRunInBulk(action: InstanceAction, app: InstalledApp) {
  if (app.vm_control_pending) return false
  const { stopped, frozen, transitioning } = describe(app)
  if (action === "start") return !transitioning && !frozen && stopped
  if (action === "stop")
    return !transitioning && !frozen && app.status === "online"
  if (action === "restart") return !transitioning && !frozen && !stopped
  if (app.power_only) return false
  if (action === "freeze") return !transitioning && !frozen
  return frozen
}

/** Row buttons are slightly more permissive than bulk, again matching the older design. */
function rowDisabled(action: InstanceAction, app: InstalledApp) {
  const { running, stopped, frozen, transitioning } = describe(app)
  if (app.vm_control_pending || transitioning) return true
  if (action === "start") return running || frozen
  if (action === "stop" || action === "restart") return stopped || frozen
  return app.power_only === true
}

/** Message keys of the known statuses, of installs and of Appboxes. */
const STATUS_KEYS: Record<string, string> = {
  online: "common.status.online",
  offline: "common.status.offline",
  inactive: "kumo.installed.statusInactive",
  restarting: "common.status.restarting",
  frozen: "common.status.frozen",
  migrating: "common.status.migrating",
  installing: "common.status.installing",
  updating: "appboxmanager.appDetail.updating",
  deleting: "kumo.installed.statusDeleting",
  suspended: "common.status.suspended"
}

/** A status as shown to the customer. An unknown one is shown as the API sends it. */
export function useStatusLabel() {
  const t = useTranslations()
  return (status: string) => {
    const value = String(status ?? "inactive").toLowerCase()
    return Object.hasOwn(STATUS_KEYS, value)
      ? t(STATUS_KEYS[value])
      : value.charAt(0).toUpperCase() + value.slice(1)
  }
}

export function InstanceStatusBadge({ status }: { status: string }) {
  const value = String(status ?? "inactive").toLowerCase()
  const statusLabel = useStatusLabel()
  const label = statusLabel(value)

  if (value === "frozen") return <Badge variant="info">{label}</Badge>
  const variant =
    value === "online"
      ? "success"
      : TRANSITIONAL.has(value)
        ? value === "deleting"
          ? "error"
          : "warning"
        : "neutral"
  return (
    <Badge variant={variant} appearance="dot" className="shrink-0">
      {label}
    </Badge>
  )
}

/**
 * Tracks which installs have a request in flight, for the row and bulk
 * spinners. Failures are reported by the requests themselves (a toast), so
 * they are not rethrown here.
 */
export function useInstanceRunner(
  onAction: (action: InstanceAction, ids: number[]) => Promise<unknown>
) {
  /** Install id → action in flight. */
  const [busy, setBusy] = useState<ReadonlyMap<number, InstanceAction>>(
    new Map()
  )
  const [bulk, setBulk] = useState<InstanceAction | null>(null)

  const runRow = async (action: InstanceAction, app: InstalledApp) => {
    setBusy((current) => new Map(current).set(app.id, action))
    try {
      await onAction(action, [app.id])
    } catch {
      // Reported by the request.
    } finally {
      setBusy((current) => {
        const next = new Map(current)
        next.delete(app.id)
        return next
      })
    }
  }

  /** Runs the action on the installs it applies to. Resolves true once they all succeed. */
  const runBulk = async (action: InstanceAction, apps: InstalledApp[]) => {
    const ids = apps
      .filter((app) => canRunInBulk(action, app))
      .map((app) => app.id)
    if (ids.length === 0) return false
    setBulk(action)
    try {
      await onAction(action, ids)
      return true
    } catch {
      return false
    } finally {
      setBulk(null)
    }
  }

  return { busy, bulk, runRow, runBulk }
}

/** Start, stop, restart, and freeze or unfreeze for one install. */
export function InstanceRowActions({
  app,
  busy,
  onRun
}: {
  app: InstalledApp
  /** The action this install has in flight, if any. */
  busy?: InstanceAction
  onRun: (action: InstanceAction) => void
}) {
  const t = useTranslations("appboxmanager.appDetail")
  const tk = useTranslations("kumo.installed")
  const actions: InstanceAction[] = [
    "start",
    "stop",
    "restart",
    app.status === "frozen" ? "unfreeze" : "freeze"
  ]

  return (
    <span className="flex items-center gap-1">
      {actions.map((action) => (
        <Tooltip
          key={action}
          content={t(action)}
          render={
            <Button
              size="sm"
              shape="square"
              icon={ACTION_ICONS[action]}
              aria-label={tk(`namedAction.${action}`, {
                name: app.display_name
              })}
              loading={busy === action}
              disabled={busy !== undefined || rowDisabled(action, app)}
              onClick={() => onRun(action)}
            />
          }
        />
      ))}
    </span>
  )
}

/** The same five actions for a selection; each is enabled when it applies to any of it. */
export function InstanceBulkActions({
  apps,
  bulk,
  onRun
}: {
  apps: InstalledApp[]
  /** The bulk action in flight, if any. */
  bulk: InstanceAction | null
  onRun: (action: InstanceAction) => void
}) {
  const t = useTranslations("appboxmanager.appDetail")

  return (
    <>
      {INSTANCE_ACTIONS.map((action) => (
        <Button
          key={action}
          size="sm"
          icon={ACTION_ICONS[action]}
          loading={bulk === action}
          disabled={
            bulk !== null || !apps.some((app) => canRunInBulk(action, app))
          }
          onClick={() => onRun(action)}
        >
          {t(action)}
        </Button>
      ))}
    </>
  )
}
