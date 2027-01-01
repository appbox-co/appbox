"use client"

import { useEffect, useRef, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Badge, Banner, Button, Empty, Table } from "@cloudflare/kumo"
import {
  ArrowCounterClockwiseIcon,
  ClockCounterClockwiseIcon,
  HardDrivesIcon,
  PauseIcon,
  PencilSimpleIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  WarningCircleIcon
} from "@phosphor-icons/react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  ACTIVE_RUN_STATES,
  RUNNING_RESTORE_STATES,
  type BackupPlan,
  type BackupRun,
  type BackupSelection,
  type RecoveryPoint,
  type RemovedSchedule
} from "@/api/backups/backups"
import {
  useBackups,
  useCreateBackupPlan,
  useDeleteBackups,
  useRemoveBackupPlan,
  useRestores,
  useRunBackup,
  useUpdateBackupPlan
} from "@/api/backups/use-backups"
import type { CyloDetail } from "@/api/cylos/cylos"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import { useInstalledApps } from "@/api/installed-apps/hooks/use-installed-apps"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { queryKeys } from "@/constants/query-keys"
import {
  isOneOf,
  parseApiDate,
  RUN_ERROR_CODES,
  SNAPSHOT_HOME
} from "@/lib/backup-format"
import { EMPTY_IN_CARD } from "../shared"
import { ActionDialog } from "../ui/actions-dialog"
import { PageFooter, usePagedRows } from "../ui/paged-rows"
import { Panel } from "../ui/panel"
import { LinesSkeleton } from "../ui/skeletons"
import { PlanDialog, type PlanValues } from "./plan-dialog"
import { RestoreDialog } from "./restore-dialog"
import { RestoreStatus } from "./restore-status"
import { RunStateBadge } from "./run-state-badge"

/** A finished restore stays on the tab for a day. */
const DAY_MS = 24 * 60 * 60 * 1000

function useDateTime() {
  const format = useFormatter()
  return (value: string) =>
    format.dateTime(parseApiDate(value), {
      dateStyle: "medium",
      timeStyle: "short"
    })
}

/** Names the apps and folders of a backup that doesn't cover the whole Appbox. */
function Covers({
  selection,
  installedApps
}: {
  selection: BackupSelection
  /** undefined while loading. */
  installedApps?: InstalledApp[]
}) {
  const t = useTranslations("appboxmanager.backups")
  const format = useFormatter()
  if (selection.instance_ids.length && !installedApps) return null
  const apps = selection.instance_ids.map(
    (id) => installedApps?.find((a) => a.id === id)?.display_name
  )
  const gone = apps.filter((name) => !name).length
  const items = [
    ...apps.filter((name) => name !== undefined),
    ...(gone ? [t("coversGone", { count: gone })] : []),
    ...selection.paths.map(
      (path) => t("picker.home") + path.slice(SNAPSHOT_HOME.length)
    )
  ]
  return (
    <p className="line-clamp-2 text-sm wrap-anywhere text-kumo-subtle">
      {t("covers", { items: format.list(items) })}
    </p>
  )
}

function RunError({ code }: { code: string }) {
  const t = useTranslations("appboxmanager.backups")
  return (
    <p className="mt-1 text-sm text-kumo-subtle">
      {isOneOf(RUN_ERROR_CODES, code)
        ? t(`runErrors.${code}`)
        : t("runErrors.other", { code })}
    </p>
  )
}

function DestinationLine({ name }: { name: string }) {
  const t = useTranslations("appboxmanager.backups")
  return (
    <p className="text-sm text-kumo-subtle">
      {t.rich("plan.to", {
        name,
        appbox: (chunks) => (
          <span className="font-medium text-kumo-default" data-anonymize-single>
            {chunks}
          </span>
        )
      })}
    </p>
  )
}

function PlanRow({
  plan,
  installedApps,
  destinationName,
  lastRun,
  busy,
  canRun,
  onRun,
  onPause,
  onEdit,
  onRemove
}: {
  plan: BackupPlan
  installedApps?: InstalledApp[]
  destinationName: string
  lastRun?: BackupRun
  busy: boolean
  canRun: boolean
  onRun: () => void
  onPause: () => void
  onEdit: () => void
  onRemove: () => void
}) {
  const t = useTranslations("appboxmanager.backups")
  const format = useFormatter()
  const dateTime = useDateTime()
  const s = plan.settings
  const weekday = format.dateTime(new Date(2024, 0, s.weekday), {
    weekday: "long"
  })
  const schedule =
    s.frequency === "hourly"
      ? t("schedule.hourly", { minute: s.time.slice(3) })
      : s.frequency === "weekly"
        ? t("schedule.weekly", { day: weekday, time: s.time })
        : t("schedule.daily", { time: s.time })

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-kumo-base text-kumo-subtle ring ring-kumo-hairline">
          <HardDrivesIcon aria-hidden="true" size={16} />
        </span>
        <div className="grid min-w-0 gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{plan.name}</span>
            {plan.paused && <Badge variant="neutral">{t("paused")}</Badge>}
          </div>
          <DestinationLine name={destinationName} />
          {plan.selection && (
            <Covers selection={plan.selection} installedApps={installedApps} />
          )}
          <p className="text-sm text-kumo-subtle">
            {schedule} · {s.timezone} ·{" "}
            {t("plan.keeps", {
              daily: s.keep_daily,
              weekly: s.keep_weekly,
              monthly: s.keep_monthly
            })}
          </p>
          {lastRun && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-kumo-subtle">
              {t("plan.last", { time: dateTime(lastRun.created_at) })}
              <RunStateBadge state={lastRun.state} />
            </p>
          )}
          {lastRun?.state === "complete" && lastRun.error_code && (
            <RunError code={lastRun.error_code} />
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
        <Button
          size="sm"
          variant="primary"
          icon={PlayIcon}
          disabled={busy || !canRun || plan.paused}
          onClick={onRun}
        >
          {t("plan.run")}
        </Button>
        <Button
          size="sm"
          icon={plan.paused ? PlayIcon : PauseIcon}
          disabled={busy}
          onClick={onPause}
        >
          {plan.paused ? t("plan.resume") : t("plan.pause")}
        </Button>
        <Button
          size="sm"
          icon={PencilSimpleIcon}
          disabled={busy}
          onClick={onEdit}
        >
          {t("plan.edit")}
        </Button>
        <Button
          size="sm"
          variant="secondary-destructive"
          icon={TrashIcon}
          disabled={busy}
          onClick={onRemove}
        >
          {t("plan.remove")}
        </Button>
      </div>
    </li>
  )
}

function RecoveryPoints({
  points,
  installedApps,
  onRestore
}: {
  points: RecoveryPoint[]
  /**
   * undefined while loading. A whole-Appbox restore lists the apps installed
   * since the backup, which it stops too, so it waits for them.
   */
  installedApps?: InstalledApp[]
  onRestore: (point: RecoveryPoint) => void
}) {
  const t = useTranslations("appboxmanager.backups")
  const dateTime = useDateTime()
  const { rows, pager } = usePagedRows(points, { sorters: {} })

  return (
    <Panel title={t("points")} count={points.length} flush>
      <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
        {t("pointsHint")}
      </p>
      {points.length === 0 ? (
        <p className="px-4 py-3 text-kumo-subtle">{t("pointsEmpty")}</p>
      ) : (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>{t("col.started")}</Table.Head>
                <Table.Head>{t("col.destination")}</Table.Head>
                <Table.Head>
                  <span className="sr-only">{t("restoreButton")}</span>
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((point) => (
                <Table.Row key={point.id}>
                  <Table.Cell className="whitespace-nowrap">
                    {dateTime(point.created_at)}
                  </Table.Cell>
                  <Table.Cell>
                    {point.destination_name}
                    {point.selection && (
                      <Covers
                        selection={point.selection}
                        installedApps={installedApps}
                      />
                    )}
                    {point.error_code && <RunError code={point.error_code} />}
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    <Button
                      size="sm"
                      icon={ArrowCounterClockwiseIcon}
                      disabled={!installedApps}
                      onClick={() => onRestore(point)}
                    >
                      {t("restoreButton")}
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <PageFooter pager={pager} />
        </>
      )}
    </Panel>
  )
}

/** Schedules that were removed while their backups stayed on the destination. */
function RemovedSchedules({
  schedules,
  points,
  destinationNameOf,
  busy,
  onDelete
}: {
  schedules: RemovedSchedule[]
  points: RecoveryPoint[]
  destinationNameOf: (cyloId: number) => string
  busy: boolean
  onDelete: (schedule: RemovedSchedule) => void
}) {
  const t = useTranslations("appboxmanager.backups")

  return (
    <Panel title={t("removedSchedules.title")} count={schedules.length} flush>
      <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
        {t("removedSchedules.hint")}
      </p>
      <ul className="divide-y divide-kumo-hairline">
        {schedules.map((schedule) => (
          <li
            key={schedule.id}
            className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="grid min-w-0 gap-0.5">
              <span className="font-medium wrap-anywhere">{schedule.name}</span>
              <DestinationLine
                name={destinationNameOf(schedule.destination_cylo_id)}
              />
              {schedule.state !== "deleting" && (
                <p className="text-sm text-kumo-subtle">
                  {schedule.state === "failed"
                    ? t("removedSchedules.failed")
                    : t("removedSchedules.points", {
                        count: points.filter((p) => p.plan_id === schedule.id)
                          .length
                      })}
                </p>
              )}
            </div>
            <Button
              size="sm"
              variant="secondary-destructive"
              icon={TrashIcon}
              className="shrink-0 self-start sm:self-auto"
              loading={schedule.state === "deleting"}
              disabled={busy || schedule.state === "deleting"}
              onClick={() => onDelete(schedule)}
            >
              {schedule.state === "deleting"
                ? t("removedSchedules.deleting")
                : t("removedSchedules.delete")}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function History({ history }: { history: BackupRun[] }) {
  const t = useTranslations("appboxmanager.backups")
  const dateTime = useDateTime()
  const { rows, pager } = usePagedRows(history, { sorters: {} })

  return (
    <Panel title={t("history")} flush>
      {history.length === 0 ? (
        <p className="px-4 py-3 text-kumo-subtle">{t("historyEmpty")}</p>
      ) : (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>{t("col.started")}</Table.Head>
                <Table.Head>{t("col.destination")}</Table.Head>
                <Table.Head>{t("col.status")}</Table.Head>
                <Table.Head className="hidden sm:table-cell">
                  {t("col.finished")}
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row key={r.id}>
                  <Table.Cell className="whitespace-nowrap">
                    {dateTime(r.created_at)}
                  </Table.Cell>
                  <Table.Cell>{r.destination_name}</Table.Cell>
                  <Table.Cell>
                    <span className="flex flex-wrap items-center gap-2">
                      <RunStateBadge state={r.state} />
                      {r.expired_at && (
                        <span className="text-sm text-kumo-subtle">
                          {t("expired")}
                        </span>
                      )}
                    </span>
                    {r.error_code && <RunError code={r.error_code} />}
                  </Table.Cell>
                  <Table.Cell className="hidden whitespace-nowrap sm:table-cell">
                    {r.finished_at ? dateTime(r.finished_at) : "—"}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <PageFooter pager={pager} />
        </>
      )}
    </Panel>
  )
}

/**
 * The Appbox's backups: where they go and when, the recovery points to
 * restore from, and every backup that ran.
 */
export function BackupsSection({ cylo }: { cylo: CyloDetail }) {
  const t = useTranslations("appboxmanager.backups")
  const cyloId = cylo.id
  const queryClient = useQueryClient()
  const { data, error, isLoading } = useBackups(cyloId)
  const { data: cylos } = useCylosSummary()
  const { data: installedApps } = useInstalledApps(cyloId)

  const createPlan = useCreateBackupPlan(cyloId)
  const updatePlan = useUpdateBackupPlan(cyloId)
  const removePlan = useRemoveBackupPlan(cyloId)
  const runBackup = useRunBackup(cyloId)
  const deleteBackups = useDeleteBackups(cyloId)
  const planBusy =
    updatePlan.isPending || removePlan.isPending || runBackup.isPending

  // A dialog's subject outlives `open`, so its text holds while it closes.
  const [editing, setEditing] = useState<BackupPlan | "new">("new")
  const [editOpen, setEditOpen] = useState(false)
  const [editKey, setEditKey] = useState(0)
  const [removing, setRemoving] = useState<BackupPlan | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [deleting, setDeleting] = useState<RemovedSchedule | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [restoreFrom, setRestoreFrom] = useState<RecoveryPoint | null>(null)

  const plans = data?.plans.filter((p) => !p.removed_at) ?? []
  const history = data?.history ?? []
  const points = data?.recovery_points ?? []
  const removedSchedules = data?.removed_schedules ?? []

  // The running restore (or one in `unknown`, which blocks new ones), else
  // the newest if it finished within the last day.
  const { data: restoreList } = useRestores(cyloId)
  const [openedAt] = useState(() => Date.now())
  const newest = restoreList?.restores[0]
  const shownRestore =
    restoreList?.active ??
    (newest?.finished_at &&
    openedAt - parseApiDate(newest.finished_at).getTime() < DAY_MS
      ? newest
      : undefined)
  const restoreRunning = !!restoreList?.active
  const restoreApplying =
    !!shownRestore && RUNNING_RESTORE_STATES.includes(shownRestore.state)
  // When a restore ends, apps have stopped and started and files changed.
  const wasApplying = useRef(false)
  useEffect(() => {
    if (wasApplying.current && !restoreApplying) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.backups.byCylo(cyloId),
        exact: true
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.byCylo(cyloId)
      })
    }
    wasApplying.current = restoreApplying
  }, [restoreApplying, cyloId, queryClient])
  const backupRunning = history.some((r) => ACTIVE_RUN_STATES.includes(r.state))

  // An Appbox low on storage has its apps stopped and refuses installs, so
  // backup storage can't be set up or run on it.
  const destinations = (cylos ?? [])
    .filter((c) => c.id !== cyloId && c.status === "online" && !c.is_low_quota)
    .map((c) => ({ id: c.id, name: c.name }))
  const cyloNameOf = (id: number) =>
    cylos?.find((c) => c.id === id)?.name || t("anotherAppbox")
  const lastRunOf = (planId: string) =>
    history.find((r) => r.plan_id === planId)

  const openEditor = (plan: BackupPlan | "new") => {
    createPlan.reset()
    updatePlan.reset()
    setEditing(plan)
    setEditKey((key) => key + 1)
    setEditOpen(true)
  }

  function savePlan(values: PlanValues) {
    if (editing === "new") {
      createPlan.mutate(
        {
          name: values.name,
          destination_kind: "appbox",
          destination_cylo_id: values.destinationCyloId!,
          settings: values.settings,
          selection: values.selection
        },
        {
          onSuccess: (res) => {
            setEditOpen(false)
            toast.success(
              t("toast.added"),
              res?.preparing ? { description: t("toast.preparing") } : {}
            )
          }
        }
      )
    } else {
      updatePlan.mutate(
        {
          planId: editing.id,
          input: {
            name: values.name,
            settings: values.settings,
            selection: values.selection
          }
        },
        {
          onSuccess: () => {
            setEditOpen(false)
            toast.success(t("toast.saved"))
          }
        }
      )
    }
  }

  function run(plan: BackupPlan) {
    runBackup.mutate(plan.id, {
      onSuccess: (res) =>
        res?.capture_id
          ? toast.success(t("toast.started"))
          : toast.info(t("toast.skipped")),
      onError: (e) => toast.error(e.message || t("toast.failed"))
    })
  }

  function togglePause(plan: BackupPlan) {
    updatePlan.mutate(
      { planId: plan.id, input: { paused: !plan.paused } },
      {
        onSuccess: () =>
          toast.success(plan.paused ? t("toast.resumed") : t("toast.paused")),
        onError: (e) => toast.error(e.message || t("toast.failed"))
      }
    )
  }

  if (isLoading) {
    return (
      <Panel title={t("destinations")} flush>
        <LinesSkeleton />
      </Panel>
    )
  }

  if (error || !data) {
    return (
      <Banner
        role="alert"
        variant="error"
        icon={<WarningCircleIcon weight="fill" />}
        text={error?.message || t("loadFailed")}
      />
    )
  }

  const editError = (editing === "new" ? createPlan.error : updatePlan.error)
    ?.message

  return (
    <div className="grid grid-cols-1 gap-6">
      <p className="text-kumo-subtle">{t("description")}</p>

      {shownRestore && (
        <div className="rounded-lg bg-kumo-base p-5 ring ring-kumo-hairline">
          <RestoreStatus restore={shownRestore} />
        </div>
      )}

      <Panel
        title={t("destinations")}
        count={plans.length}
        action={
          <Button
            size="sm"
            icon={PlusIcon}
            disabled={!destinations.length}
            onClick={() => openEditor("new")}
          >
            {t("add")}
          </Button>
        }
        flush
      >
        {plans.length > 0 && cylos && !destinations.length && (
          <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
            {t("emptyNoAppbox")}
          </p>
        )}
        {plans.length === 0 ? (
          <Empty
            className={EMPTY_IN_CARD}
            size="sm"
            icon={<ClockCounterClockwiseIcon size={32} />}
            title={t("emptyTitle")}
            description={
              destinations.length ? t("emptyBody") : t("emptyNoAppbox")
            }
          />
        ) : (
          <ul className="divide-y divide-kumo-hairline">
            {plans.map((plan) => (
              <PlanRow
                key={plan.id}
                plan={plan}
                installedApps={installedApps}
                destinationName={cyloNameOf(plan.destination_cylo_id)}
                lastRun={lastRunOf(plan.id)}
                busy={planBusy}
                canRun={!backupRunning && !restoreRunning}
                onRun={() => run(plan)}
                onPause={() => togglePause(plan)}
                onEdit={() => openEditor(plan)}
                onRemove={() => {
                  removePlan.reset()
                  setRemoving(plan)
                  setRemoveOpen(true)
                }}
              />
            ))}
          </ul>
        )}
      </Panel>

      <RecoveryPoints
        points={points}
        installedApps={installedApps}
        onRestore={setRestoreFrom}
      />

      {removedSchedules.length > 0 && (
        <RemovedSchedules
          schedules={removedSchedules}
          points={points}
          destinationNameOf={cyloNameOf}
          busy={deleteBackups.isPending}
          onDelete={(schedule) => {
            deleteBackups.reset()
            setDeleting(schedule)
            setDeleteOpen(true)
          }}
        />
      )}

      <History history={history} />

      <PlanDialog
        key={editKey}
        open={editOpen}
        onOpenChange={setEditOpen}
        cyloId={cyloId}
        serverName={cylo.server_name}
        installedApps={installedApps}
        plan={editing === "new" ? undefined : editing}
        destinations={destinations}
        pending={createPlan.isPending || updatePlan.isPending}
        error={editOpen ? editError : undefined}
        onSave={savePlan}
      />

      <ActionDialog
        open={removeOpen}
        onOpenChange={(next) => !removePlan.isPending && setRemoveOpen(next)}
        alert
        title={t("removeTitle")}
        description={t("removeBody", { name: removing?.name ?? "" })}
        error={
          removeOpen && removePlan.error
            ? removePlan.error.message || t("toast.failed")
            : undefined
        }
        cancelLabel={t("form.cancel")}
        cancelDisabled={removePlan.isPending}
        cancelAutoFocus
        onCancel={() => setRemoveOpen(false)}
        confirmLabel={t("plan.remove")}
        confirmLoading={removePlan.isPending}
        confirmDisabled={removePlan.isPending}
        destructive
        onConfirm={() =>
          removing &&
          removePlan.mutate(removing.id, {
            onSuccess: () => {
              setRemoveOpen(false)
              toast.success(t("toast.removed"))
            }
          })
        }
      />

      <ActionDialog
        open={deleteOpen}
        onOpenChange={(next) => !deleteBackups.isPending && setDeleteOpen(next)}
        alert
        title={t("removedSchedules.deleteTitle")}
        description={t("removedSchedules.deleteBody", {
          name: deleting?.name ?? "",
          destination: deleting ? cyloNameOf(deleting.destination_cylo_id) : ""
        })}
        error={
          deleteOpen && deleteBackups.error
            ? deleteBackups.error.message || t("toast.failed")
            : undefined
        }
        cancelLabel={t("form.cancel")}
        cancelDisabled={deleteBackups.isPending}
        cancelAutoFocus
        onCancel={() => setDeleteOpen(false)}
        confirmLabel={t("removedSchedules.delete")}
        confirmLoading={deleteBackups.isPending}
        confirmDisabled={deleteBackups.isPending}
        destructive
        onConfirm={() =>
          deleting &&
          deleteBackups.mutate(deleting.id, {
            onSuccess: () => {
              setDeleteOpen(false)
              toast.success(t("toast.deleting"))
            }
          })
        }
      />

      {restoreFrom && (
        <RestoreDialog
          cyloId={cyloId}
          cyloName={cylo.name}
          point={restoreFrom}
          installedApps={installedApps ?? []}
          blocked={backupRunning || restoreRunning}
          onClose={() => setRestoreFrom(null)}
        />
      )}
    </div>
  )
}
