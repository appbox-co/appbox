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
  type BackupRunState,
  type RecoveryPoint
} from "@/api/backups/backups"
import {
  useBackups,
  useCreateBackupPlan,
  useRemoveBackupPlan,
  useRestores,
  useRunBackup,
  useUpdateBackupPlan
} from "@/api/backups/use-backups"
import type { CyloDetail } from "@/api/cylos/cylos"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import { useInstalledApps } from "@/api/installed-apps/hooks/use-installed-apps"
import { queryKeys } from "@/constants/query-keys"
import { isOneOf, parseApiDate, RUN_ERROR_CODES } from "@/lib/backup-format"
import { EMPTY_IN_CARD } from "../shared"
import { ActionDialog } from "../ui/actions-dialog"
import { PageFooter, usePagedRows } from "../ui/paged-rows"
import { Panel } from "../ui/panel"
import { LinesSkeleton } from "../ui/skeletons"
import { PlanDialog, type PlanValues } from "./plan-dialog"
import { RestoreDialog } from "./restore-dialog"
import { RestoreStatus } from "./restore-status"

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

function RunStateBadge({ state }: { state: BackupRunState }) {
  const t = useTranslations("appboxmanager.backups")
  // Running states are warnings, as Kumo shows an app that is changing.
  const variant =
    state === "complete"
      ? "success"
      : state === "failed"
        ? "error"
        : state === "skipped"
          ? "neutral"
          : "warning"
  return (
    <Badge variant={variant} appearance="dot">
      {t(`runState.${state}`)}
    </Badge>
  )
}

function PlanRow({
  plan,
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
          <p className="text-sm text-kumo-subtle">
            {t.rich("plan.to", {
              name: destinationName,
              appbox: (chunks) => (
                <span
                  className="font-medium text-kumo-default"
                  data-anonymize-single
                >
                  {chunks}
                </span>
              )
            })}
          </p>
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
  canRestore,
  onRestore
}: {
  points: RecoveryPoint[]
  canRestore: boolean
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
                  <Table.Cell>{point.destination_name}</Table.Cell>
                  <Table.Cell className="text-right">
                    <Button
                      size="sm"
                      icon={ArrowCounterClockwiseIcon}
                      disabled={!canRestore}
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
                    {r.error_code && (
                      <span className="mt-1 block text-sm text-kumo-subtle">
                        {isOneOf(RUN_ERROR_CODES, r.error_code)
                          ? t(`runErrors.${r.error_code}`)
                          : t("runErrors.other", { code: r.error_code })}
                      </span>
                    )}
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
  const planBusy =
    updatePlan.isPending || removePlan.isPending || runBackup.isPending

  // A dialog's subject outlives `open`, so its text holds while it closes.
  const [editing, setEditing] = useState<BackupPlan | "new">("new")
  const [editOpen, setEditOpen] = useState(false)
  const [editKey, setEditKey] = useState(0)
  const [removing, setRemoving] = useState<BackupPlan | null>(null)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [restoreFrom, setRestoreFrom] = useState<RecoveryPoint | null>(null)

  const plans = data?.plans.filter((p) => !p.removed_at) ?? []
  const history = data?.history ?? []
  const points = data?.recovery_points ?? []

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

  // Nothing installs on an Appbox that is low on storage, the backup storage
  // included, so its destination would never be ready.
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
          settings: values.settings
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
          input: { name: values.name, settings: values.settings }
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
        // A whole-Appbox restore lists the apps installed since the backup,
        // which it stops too, so it waits for the app list.
        canRestore={!!installedApps}
        onRestore={setRestoreFrom}
      />

      <History history={history} />

      <PlanDialog
        key={editKey}
        open={editOpen}
        onOpenChange={setEditOpen}
        cyloId={cyloId}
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
