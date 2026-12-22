"use client"

import { useEffect, useRef, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { useQueryClient } from "@tanstack/react-query"
import {
  History,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Server,
  Trash2
} from "lucide-react"
import { toast } from "sonner"
import {
  ACTIVE_RUN_STATES,
  RUNNING_RESTORE_STATES,
  type BackupPlan,
  type BackupRun,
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
import { useCylo, useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import { useInstalledApps } from "@/api/installed-apps/hooks/use-installed-apps"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import { queryKeys } from "@/constants/query-keys"
import {
  isOneOf,
  parseApiDate,
  RUN_ERROR_CODES,
  runStateClass
} from "@/lib/backup-format"
import { cn } from "@/lib/utils"
import { PlanForm, type PlanFormValues } from "./plan-form"
import { RestoreDialog } from "./restore-dialog"
import { RestoreStatus } from "./restore-status"

const PAGE = 10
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

function ShowMore({
  shown,
  total,
  onMore
}: {
  shown: number
  total: number
  onMore: () => void
}) {
  const t = useTranslations("appboxmanager.backups")
  if (shown >= total) return null
  return (
    <Button variant="ghost" size="sm" onClick={onMore}>
      {t("showMore", { count: Math.min(PAGE, total - shown) })}
    </Button>
  )
}

function PlanCard({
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
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Server className="size-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{plan.name}</span>
            {plan.paused && (
              <Badge variant="outline" className="text-xs">
                {t("paused")}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t.rich("plan.to", {
              name: destinationName,
              appbox: (chunks) => (
                <span
                  className="font-medium text-foreground"
                  data-anonymize-single
                >
                  {chunks}
                </span>
              )
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {schedule} · {s.timezone}
            {` · ${t("plan.keeps", {
              daily: s.keep_daily,
              weekly: s.keep_weekly,
              monthly: s.keep_monthly
            })}`}
          </p>
          {lastRun && (
            <p className="text-xs text-muted-foreground">
              {t("plan.last", { time: dateTime(lastRun.created_at) })}{" "}
              <Badge
                variant="outline"
                className={cn("ml-1 text-[10px]", runStateClass(lastRun.state))}
              >
                {t(`runState.${lastRun.state}`)}
              </Badge>
            </p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
        <Button
          size="sm"
          disabled={busy || !canRun || plan.paused}
          onClick={onRun}
        >
          <Play className="mr-1.5 size-3.5" />
          {t("plan.run")}
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={onPause}>
          {plan.paused ? (
            <Play className="mr-1.5 size-3.5" />
          ) : (
            <Pause className="mr-1.5 size-3.5" />
          )}
          {plan.paused ? t("plan.resume") : t("plan.pause")}
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={onEdit}>
          <Pencil className="mr-1.5 size-3.5" />
          {t("plan.edit")}
        </Button>
        <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
          <Trash2 className="mr-1.5 size-3.5" />
          {t("plan.remove")}
        </Button>
      </div>
    </li>
  )
}

export function BackupsTab({ cyloId }: { cyloId: number }) {
  const t = useTranslations("appboxmanager.backups")
  const dateTime = useDateTime()
  const queryClient = useQueryClient()
  const { data, error, isLoading } = useBackups(cyloId)
  const { data: cylo } = useCylo(cyloId)
  const { data: cylos } = useCylosSummary()
  const { data: installedApps } = useInstalledApps(cyloId)

  const createPlan = useCreateBackupPlan(cyloId)
  const updatePlan = useUpdateBackupPlan(cyloId)
  const removePlan = useRemoveBackupPlan(cyloId)
  const runBackup = useRunBackup(cyloId)
  const planBusy =
    updatePlan.isPending || removePlan.isPending || runBackup.isPending

  const [editing, setEditing] = useState<BackupPlan | "new" | null>(null)
  const [removing, setRemoving] = useState<BackupPlan | null>(null)
  const [restoreFrom, setRestoreFrom] = useState<RecoveryPoint | null>(null)
  const [pointsShown, setPointsShown] = useState(PAGE)
  const [historyShown, setHistoryShown] = useState(PAGE)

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

  const destinations = (cylos ?? [])
    .filter((c) => c.id !== cyloId && c.status === "online")
    .map((c) => ({ id: c.id, name: c.name }))
  const cyloNameOf = (id: number | null) =>
    (id !== null && cylos?.find((c) => c.id === id)?.name) || t("anotherAppbox")
  const lastRunOf = (planId: string) =>
    history.find((r) => r.plan_id === planId)

  const editError = (editing === "new" ? createPlan.error : updatePlan.error)
    ?.message

  function savePlan(values: PlanFormValues) {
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
            setEditing(null)
            toast.success(
              t("toast.added"),
              res?.preparing ? { description: t("toast.preparing") } : {}
            )
          }
        }
      )
    } else if (editing) {
      updatePlan.mutate(
        {
          planId: editing.id,
          input: { name: values.name, settings: values.settings }
        },
        {
          onSuccess: () => {
            setEditing(null)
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
      <div
        role="status"
        className="flex h-40 items-center justify-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" />
        {t("loading")}
      </div>
    )
  }

  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error.message || t("loadFailed")}
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm text-muted-foreground">
          {t("description")}
        </p>
        <Button
          size="sm"
          className="w-full sm:w-auto"
          onClick={() => {
            createPlan.reset()
            setEditing("new")
          }}
        >
          <Plus className="mr-1.5 size-4" />
          {t("add")}
        </Button>
      </div>

      {shownRestore && (
        <Card>
          <CardContent className="p-6">
            <RestoreStatus restore={shownRestore} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("destinations")}</CardTitle>
        </CardHeader>
        <CardContent>
          {plans.length === 0 ? (
            <div className="space-y-1 rounded-lg border border-dashed p-6 text-center">
              <p className="text-sm font-medium">{t("emptyTitle")}</p>
              <p className="text-sm text-muted-foreground">
                {destinations.length ? t("emptyBody") : t("emptyNoAppbox")}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  destinationName={cyloNameOf(plan.destination_cylo_id)}
                  lastRun={lastRunOf(plan.id)}
                  busy={planBusy}
                  canRun={!backupRunning && !restoreRunning}
                  onRun={() => run(plan)}
                  onPause={() => togglePause(plan)}
                  onEdit={() => {
                    updatePlan.reset()
                    setEditing(plan)
                  }}
                  onRemove={() => {
                    removePlan.reset()
                    setRemoving(plan)
                  }}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("points")}</CardTitle>
          <p className="text-sm text-muted-foreground">{t("pointsHint")}</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {points.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("pointsEmpty")}</p>
          ) : (
            <>
              <ul className="divide-y rounded-lg border">
                {points.slice(0, pointsShown).map((point) => (
                  <li
                    key={point.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {dateTime(point.created_at)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {point.destination_name}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!cylo}
                      onClick={() => setRestoreFrom(point)}
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      {t("restoreButton")}
                    </Button>
                  </li>
                ))}
              </ul>
              <ShowMore
                shown={pointsShown}
                total={points.length}
                onMore={() => setPointsShown((n) => n + PAGE)}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="size-4" />
            {t("history")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("historyEmpty")}</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("col.started")}</TableHead>
                    <TableHead>{t("col.destination")}</TableHead>
                    <TableHead>{t("col.status")}</TableHead>
                    <TableHead className="hidden sm:table-cell">
                      {t("col.finished")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.slice(0, historyShown).map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">
                        {dateTime(r.created_at)}
                      </TableCell>
                      <TableCell>{r.destination_name}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn("text-xs", runStateClass(r.state))}
                        >
                          {t(`runState.${r.state}`)}
                        </Badge>
                        {r.expired_at && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {t("expired")}
                          </span>
                        )}
                        {r.error_code && (
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {isOneOf(RUN_ERROR_CODES, r.error_code)
                              ? t(`runErrors.${r.error_code}`)
                              : t("runErrors.other", {
                                  code: r.error_code
                                })}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">
                        {r.finished_at ? dateTime(r.finished_at) : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ShowMore
                shown={historyShown}
                total={history.length}
                onMore={() => setHistoryShown((n) => n + PAGE)}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open && !createPlan.isPending && !updatePlan.isPending)
            setEditing(null)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing === "new" ? t("form.addTitle") : t("form.editTitle")}
            </DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {editing && (
            <PlanForm
              key={editing === "new" ? "new" : editing.id}
              cyloId={cyloId}
              plan={editing === "new" ? undefined : editing}
              destinations={destinations}
              pending={createPlan.isPending || updatePlan.isPending}
              error={editError}
              onCancel={() => setEditing(null)}
              onSave={savePlan}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !removePlan.isPending) setRemoving(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("removeTitle")}</DialogTitle>
            <DialogDescription>
              {t("removeBody", { name: removing?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          {removePlan.error && (
            <p role="alert" className="text-sm text-destructive">
              {removePlan.error.message || t("toast.failed")}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={removePlan.isPending}
              onClick={() => setRemoving(null)}
            >
              {t("form.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={removePlan.isPending}
              onClick={() =>
                removing &&
                removePlan.mutate(removing.id, {
                  onSuccess: () => {
                    setRemoving(null)
                    toast.success(t("toast.removed"))
                  }
                })
              }
            >
              {removePlan.isPending && (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              )}
              {t("plan.remove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {restoreFrom && cylo && (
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
