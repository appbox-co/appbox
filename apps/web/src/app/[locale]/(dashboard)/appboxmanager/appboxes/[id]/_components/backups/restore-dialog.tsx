"use client"

import { useId, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  FolderOpen,
  Loader2,
  Package,
  type LucideIcon
} from "lucide-react"
import type {
  RecoveryPoint,
  RecoveryPointApp,
  RestoreMode,
  RestoreRequest
} from "@/api/backups/backups"
import {
  useRestores,
  useSnapshotFiles,
  useStartRestore
} from "@/api/backups/use-backups"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  appLabel,
  MAX_RESTORE_PATHS,
  parseApiDate,
  restoredFolder
} from "@/lib/backup-format"
import { cn } from "@/lib/utils"
import { RestoreStatus } from "./restore-status"
import { SnapshotFilePicker } from "./snapshot-file-picker"

type Step = "choose" | RestoreMode | "confirm" | "started"

function AppLine({
  app
}: {
  app: { display_name: string; domain: string; vm: boolean }
}) {
  const t = useTranslations("appboxmanager.backups.restore")
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="font-medium">{app.display_name}</span>
      <span className="truncate text-xs text-muted-foreground">
        {app.domain}
      </span>
      {app.vm && (
        <Badge variant="outline" className="text-[10px]">
          {t("vm")}
        </Badge>
      )}
    </span>
  )
}

function AppList({
  title,
  hint,
  apps,
  empty
}: {
  title: string
  hint?: string
  apps: { key: string; display_name: string; domain: string; vm: boolean }[]
  empty: string
}) {
  return (
    <section className="space-y-1.5">
      <h4 className="text-sm font-medium">{title}</h4>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {apps.length ? (
        <ul className="space-y-1 rounded-lg border p-2 text-sm">
          {apps.map((app) => (
            <li key={app.key} className="px-1 py-0.5">
              <AppLine app={app} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  )
}

const pointApp = (a: RecoveryPointApp) => ({
  key: String(a.id),
  display_name: appLabel(a),
  domain: a.domain ?? "",
  vm: a.type === "vm"
})

/**
 * Restore from one recovery point: choose files and folders, one app or the
 * whole Appbox, confirm, then follow the restore until it ends.
 */
export function RestoreDialog({
  cyloId,
  cyloName,
  point,
  installedApps,
  blocked,
  onClose
}: {
  cyloId: number
  cyloName: string
  point: RecoveryPoint
  /** The Appbox's apps now, to show which were added since the backup. */
  installedApps: InstalledApp[]
  /** Another backup or restore is running; starting one would be refused. */
  blocked: boolean
  onClose: () => void
}) {
  const t = useTranslations("appboxmanager.backups.restore")
  const format = useFormatter()
  const id = useId()
  const [step, setStep] = useState<Step>("choose")
  const [mode, setMode] = useState<RestoreMode>("files")
  const [paths, setPaths] = useState<string[]>([])
  const [appId, setAppId] = useState<number | null>(null)
  const [typed, setTyped] = useState("")
  const [restoreId, setRestoreId] = useState<string | null>(null)

  const start = useStartRestore(cyloId)
  const { data: restoreList } = useRestores(cyloId)
  const restore =
    restoreList?.restores.find((r) => r.id === restoreId) ?? start.data
  // The top level of the recovery point also lists its apps.
  const top = useSnapshotFiles(cyloId, point.id, "/")

  const when = format.dateTime(parseApiDate(point.created_at), {
    dateStyle: "medium",
    timeStyle: "short"
  })
  const folder = `storage/${restoredFolder(point.created_at)}/`
  // undefined while loading; null when the list couldn't be read, so only
  // files can be restored.
  const apps = top.isLoading
    ? undefined
    : ((top.data && "entries" in top.data ? top.data.apps : undefined) ?? null)
  const stillInstalled = (apps ?? []).filter((a) => a.installed)
  const gone = (apps ?? []).filter((a) => !a.installed)
  const inPoint = new Set((apps ?? []).map((a) => a.id))
  // System apps (on every Appbox) aren't in recovery points' app lists.
  const addedSince = installedApps.filter(
    (a) => !inPoint.has(a.id) && a.cylo_default !== 1
  )
  const chosenApp = stillInstalled.find((a) => a.id === appId)
  const nameMatches = typed.trim() === cyloName

  function submit() {
    let request: RestoreRequest
    if (mode === "files") {
      request = { run_id: point.id, mode, selection: { paths } }
    } else if (mode === "app") {
      request = {
        run_id: point.id,
        mode,
        selection: { instance_ids: [appId!] },
        confirm: typed.trim()
      }
    } else {
      request = { run_id: point.id, mode, selection: {}, confirm: typed.trim() }
    }
    start.mutate(request, {
      onSuccess: (res) => {
        setRestoreId(res.id)
        setStep("started")
      }
    })
  }

  const choices: { mode: RestoreMode; icon: LucideIcon }[] = [
    { mode: "files", icon: FolderOpen },
    { mode: "app", icon: Package },
    { mode: "full", icon: Boxes }
  ]

  const back = (to: Step) => (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        start.reset()
        setStep(to)
      }}
      disabled={start.isPending}
    >
      <ArrowLeft className="mr-1.5 size-4" />
      {t("back")}
    </Button>
  )

  const startError = start.error && (
    <p role="alert" className="text-sm text-destructive">
      {start.error.message || t("startFailed")}
    </p>
  )

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !start.isPending) onClose()
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("dialogDescription", {
              time: when,
              destination: point.destination_name
            })}
          </DialogDescription>
        </DialogHeader>

        {step === "choose" && (
          <>
            <div
              role="radiogroup"
              aria-label={t("chooseLabel")}
              className="grid gap-3"
            >
              {choices.map((c) => (
                <button
                  key={c.mode}
                  type="button"
                  role="radio"
                  aria-checked={mode === c.mode}
                  disabled={c.mode !== "files" && !apps}
                  onClick={() => setMode(c.mode)}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50",
                    mode === c.mode && "border-primary ring-1 ring-primary"
                  )}
                >
                  <c.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <span className="space-y-1">
                    <span className="block text-sm font-medium">
                      {t(`mode.${c.mode}.title`)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t(`mode.${c.mode}.description`)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {apps === undefined && (
              <p
                role="status"
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin" />
                {t("loadingApps")}
              </p>
            )}
            {apps === null && (
              <p className="text-sm text-muted-foreground">
                {t("appsUnreadable")}
              </p>
            )}
            {blocked && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                {t("blocked")}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                {t("cancel")}
              </Button>
              <Button
                type="button"
                disabled={blocked}
                onClick={() => setStep(mode)}
              >
                {t("next")}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "files" && (
          <>
            <SnapshotFilePicker
              cyloId={cyloId}
              runId={point.id}
              apps={apps ?? []}
              selected={paths}
              onChange={setPaths}
            />
            <p className="rounded-lg bg-muted/50 p-3 text-sm">
              {t.rich("filesWhere", {
                folder,
                path: (chunks) => (
                  <span className="break-all font-mono">{chunks}</span>
                )
              })}
            </p>
            {paths.length > MAX_RESTORE_PATHS && (
              <p role="alert" className="text-sm text-destructive">
                {t("tooMany", { max: MAX_RESTORE_PATHS })}
              </p>
            )}
            {startError}
            <DialogFooter>
              {back("choose")}
              <Button
                type="button"
                disabled={
                  !paths.length ||
                  paths.length > MAX_RESTORE_PATHS ||
                  start.isPending
                }
                onClick={submit}
              >
                {start.isPending && (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                )}
                {t("restoreFiles", { count: paths.length })}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "app" && (
          <>
            <p className="text-sm font-medium">{t("appLabel")}</p>
            {stillInstalled.length ? (
              <div
                role="radiogroup"
                aria-label={t("appLabel")}
                className="space-y-2"
              >
                {stillInstalled.map((app) => (
                  <label
                    key={app.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm hover:bg-muted/50",
                      appId === app.id && "border-primary ring-1 ring-primary"
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-app`}
                      className="accent-primary"
                      checked={appId === app.id}
                      onChange={() => setAppId(app.id)}
                    />
                    <AppLine app={pointApp(app)} />
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("noApps")}</p>
            )}
            {gone.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("goneHint", {
                  apps: gone.map(appLabel).join(", ")
                })}
              </p>
            )}
            <DialogFooter>
              {back("choose")}
              <Button
                type="button"
                disabled={!chosenApp}
                onClick={() => {
                  setTyped("")
                  setStep("confirm")
                }}
              >
                {t("next")}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "full" && (
          <>
            <AppList
              title={t("full.restoredTitle")}
              hint={t("full.restoredHint")}
              apps={stillInstalled.map(pointApp)}
              empty={t("full.restoredEmpty")}
            />
            <AppList
              title={t("full.addedTitle")}
              hint={t("full.addedHint")}
              apps={addedSince.map((a) => ({
                key: String(a.id),
                display_name: a.display_name,
                domain: a.domain,
                vm: a.app_type === "vm"
              }))}
              empty={t("full.addedEmpty")}
            />
            <AppList
              title={t("full.goneTitle")}
              hint={t("full.goneHint", { folder: `${folder}apps/` })}
              apps={gone.map(pointApp)}
              empty={t("full.goneEmpty")}
            />
            <DialogFooter>
              {back("choose")}
              <Button
                type="button"
                onClick={() => {
                  setTyped("")
                  setStep("confirm")
                }}
              >
                {t("next")}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "confirm" && (
          <>
            <div className="space-y-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle className="size-4 shrink-0 text-red-600" />
                {t("confirm.title")}
              </p>
              <p>
                {mode === "app"
                  ? t("confirm.appStops", {
                      app: chosenApp ? appLabel(chosenApp) : ""
                    })
                  : t("confirm.fullStops", {
                      apps:
                        stillInstalled.map(appLabel).join(", ") ||
                        t("confirm.noApps")
                    })}
              </p>
              {mode === "full" && addedSince.length > 0 && (
                <p>
                  {t("confirm.fullAddedStop", {
                    apps: addedSince.map((a) => a.display_name).join(", ")
                  })}
                </p>
              )}
              <p>
                {mode === "app"
                  ? t("confirm.appReplaced", { time: when })
                  : t("confirm.fullReplaced", { time: when })}
              </p>
              <p className="font-medium">{t("confirm.notKept")}</p>
              <p>
                {mode === "app"
                  ? t("confirm.appRestart")
                  : t("confirm.restart")}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-confirm`}>
                {t.rich("confirm.typeName", {
                  name: cyloName,
                  strong: (chunks) => (
                    <span className="font-mono font-semibold">{chunks}</span>
                  )
                })}
              </Label>
              <Input
                id={`${id}-confirm`}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                data-anonymize-single
              />
            </div>
            {startError}
            <DialogFooter>
              {back(mode)}
              <Button
                type="button"
                variant="destructive"
                disabled={!nameMatches || start.isPending}
                onClick={submit}
              >
                {start.isPending && (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                )}
                {mode === "app"
                  ? t("confirm.restoreApp", {
                      app: chosenApp ? appLabel(chosenApp) : ""
                    })
                  : t("confirm.restoreFull")}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "started" && (
          <>
            {restore ? (
              <RestoreStatus restore={restore} />
            ) : (
              <div
                role="status"
                className="flex h-24 items-center justify-center gap-2 text-sm text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin" />
                {t("starting")}
              </div>
            )}
            <DialogFooter>
              <Button type="button" onClick={onClose}>
                {t("close")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
