"use client"

import { useState, type ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Badge, Banner, Button, Dialog, Input, Radio } from "@cloudflare/kumo"
import {
  ArrowLeftIcon,
  InfoIcon,
  WarningCircleIcon,
  WarningIcon
} from "@phosphor-icons/react"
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
import {
  appLabel,
  MAX_RESTORE_PATHS,
  parseApiDate,
  restoredFolder
} from "@/lib/backup-format"
import { LoadingRow } from "../ui/field-parts"
import { path, RestoreStatus } from "./restore-status"
import { SnapshotFilePicker } from "./snapshot-file-picker"

type Step = "choose" | RestoreMode | "confirm" | "started"

interface AppRow {
  key: string
  name: string
  domain: string
  vm: boolean
}

const pointApp = (a: RecoveryPointApp): AppRow => ({
  key: String(a.id),
  name: appLabel(a),
  domain: a.domain ?? "",
  vm: a.type === "vm"
})

function AppLine({ app }: { app: AppRow }) {
  const t = useTranslations("appboxmanager.backups.restore")
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="font-medium">{app.name}</span>
      <span className="truncate text-kumo-subtle">{app.domain}</span>
      {app.vm && <Badge variant="neutral">{t("vm")}</Badge>}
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
  hint: string
  apps: AppRow[]
  empty: string
}) {
  return (
    <section className="grid gap-1.5">
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-kumo-subtle">{hint}</p>
      {apps.length ? (
        <ul className="grid gap-1 rounded-lg p-2 ring ring-kumo-hairline">
          {apps.map((app) => (
            <li key={app.key} className="px-1 py-0.5">
              <AppLine app={app} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-kumo-subtle">{empty}</p>
      )}
    </section>
  )
}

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
  const [step, setStep] = useState<Step>("choose")
  const [mode, setMode] = useState<RestoreMode>("files")
  const [paths, setPaths] = useState<string[]>([])
  const [appId, setAppId] = useState<string | null>(null)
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
  const chosenApp = stillInstalled.find((a) => String(a.id) === appId)
  const nameMatches = typed.trim() === cyloName

  function submit() {
    let request: RestoreRequest
    if (mode === "files") {
      request = { run_id: point.id, mode, selection: { paths } }
    } else if (mode === "app") {
      if (!chosenApp) return
      request = {
        run_id: point.id,
        mode,
        selection: { instance_ids: [chosenApp.id] },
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

  const goTo = (to: Step) => {
    start.reset()
    if (to === "confirm") setTyped("")
    setStep(to)
  }

  /** The footer: Cancel or Back on the left of the step's own action. */
  const footer = (back: Step | null, action: ReactNode) => (
    <div className="flex flex-wrap justify-end gap-2">
      {back ? (
        <Button
          icon={ArrowLeftIcon}
          disabled={start.isPending}
          onClick={() => goTo(back)}
        >
          {t("back")}
        </Button>
      ) : (
        <Button onClick={onClose}>{t("cancel")}</Button>
      )}
      {action}
    </div>
  )

  const startError = start.error && (
    <Banner
      role="alert"
      variant="error"
      icon={<WarningCircleIcon weight="fill" />}
      title={start.error.message || t("startFailed")}
    />
  )

  const confirmLines =
    mode === "app"
      ? [
          t("confirm.appStops", { app: chosenApp ? appLabel(chosenApp) : "" }),
          t("confirm.appReplaced", { time: when })
        ]
      : [
          t("confirm.fullStops", {
            apps: stillInstalled.map(appLabel).join(", ") || t("confirm.noApps")
          }),
          ...(addedSince.length
            ? [
                t("confirm.fullAddedStop", {
                  apps: addedSince.map((a) => a.display_name).join(", ")
                })
              ]
            : []),
          t("confirm.fullReplaced", { time: when })
        ]

  return (
    // One role for every step: Kumo renders a different component per role,
    // so changing it would remount the dialog.
    <Dialog.Root
      role="dialog"
      open
      onOpenChange={(open) => {
        if (!open && !start.isPending) onClose()
      }}
    >
      <Dialog size="lg">
        <div className="grid max-h-[85vh] grid-cols-1 gap-5 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-1.5">
            <Dialog.Title className="text-lg font-semibold">
              {t("dialogTitle")}
            </Dialog.Title>
            <Dialog.Description className="text-kumo-subtle">
              {t("dialogDescription", {
                time: when,
                destination: point.destination_name
              })}
            </Dialog.Description>
          </div>

          {step === "choose" && (
            <>
              <Radio.Group
                legend={t("chooseLabel")}
                appearance="card"
                value={mode}
                onValueChange={(value) => setMode(value as RestoreMode)}
              >
                {(["files", "app", "full"] as const).map((value) => (
                  <Radio.Item
                    key={value}
                    value={value}
                    disabled={
                      (value !== "files" && !apps) ||
                      (value === "full" && !!point.selection)
                    }
                    label={t(`mode.${value}.title`)}
                    description={
                      value === "full" && point.selection
                        ? t("notWhole")
                        : t(`mode.${value}.description`)
                    }
                  />
                ))}
              </Radio.Group>
              {apps === undefined && (
                <div role="status">
                  <LoadingRow>{t("loadingApps")}</LoadingRow>
                </div>
              )}
              {apps === null && (
                <p className="text-kumo-subtle">{t("appsUnreadable")}</p>
              )}
              {blocked && (
                <Banner
                  variant="alert"
                  icon={<InfoIcon weight="fill" />}
                  text={t("blocked")}
                />
              )}
              {footer(
                null,
                <Button
                  variant="primary"
                  disabled={blocked}
                  onClick={() => goTo(mode)}
                >
                  {t("next")}
                </Button>
              )}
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
              <p className="rounded-lg bg-kumo-tint px-3 py-2">
                {t.rich("filesWhere", { folder, path })}
              </p>
              {paths.length > MAX_RESTORE_PATHS && (
                <Banner
                  role="alert"
                  variant="error"
                  icon={<WarningCircleIcon weight="fill" />}
                  text={t("tooMany", { max: MAX_RESTORE_PATHS })}
                />
              )}
              {startError}
              {footer(
                "choose",
                <Button
                  variant="primary"
                  loading={start.isPending}
                  disabled={
                    !paths.length ||
                    paths.length > MAX_RESTORE_PATHS ||
                    start.isPending
                  }
                  onClick={submit}
                >
                  {t("restoreFiles", { count: paths.length })}
                </Button>
              )}
            </>
          )}

          {step === "app" && (
            <>
              {stillInstalled.length ? (
                <Radio.Group
                  legend={t("appLabel")}
                  appearance="card"
                  value={appId ?? ""}
                  onValueChange={(value) => setAppId(String(value))}
                >
                  {stillInstalled.map((app) => (
                    <Radio.Item
                      key={app.id}
                      value={String(app.id)}
                      label={<AppLine app={pointApp(app)} />}
                    />
                  ))}
                </Radio.Group>
              ) : (
                <p className="text-kumo-subtle">{t("noApps")}</p>
              )}
              {gone.length > 0 && (
                <p className="text-sm text-kumo-subtle">
                  {t("goneHint", { apps: gone.map(appLabel).join(", ") })}
                </p>
              )}
              {footer(
                "choose",
                <Button
                  variant="primary"
                  disabled={!chosenApp}
                  onClick={() => goTo("confirm")}
                >
                  {t("next")}
                </Button>
              )}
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
                  name: a.display_name,
                  domain: a.domain,
                  vm: a.app_type === "vm"
                }))}
                empty={t("full.addedEmpty")}
              />
              <AppList
                title={t("full.goneTitle")}
                // Plain text, so no final "/": it would move to the front in Arabic.
                hint={t("full.goneHint", { folder: `${folder}apps` })}
                apps={gone.map(pointApp)}
                empty={t("full.goneEmpty")}
              />
              {footer(
                "choose",
                <Button variant="primary" onClick={() => goTo("confirm")}>
                  {t("next")}
                </Button>
              )}
            </>
          )}

          {step === "confirm" && (
            <>
              <Banner
                variant="error"
                icon={<WarningIcon weight="fill" />}
                title={t("confirm.title")}
                description={
                  <div className="grid gap-2">
                    {confirmLines.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                    <p className="font-medium">{t("confirm.notKept")}</p>
                    <p>
                      {mode === "app"
                        ? t("confirm.appRestart")
                        : t("confirm.restart")}
                    </p>
                  </div>
                }
              />
              <Input
                // One element, so the label wraps as a sentence, not in columns.
                label={
                  <span>
                    {t.rich("confirm.typeName", {
                      name: cyloName,
                      strong: (chunks) => (
                        <span className="font-mono font-semibold">
                          {chunks}
                        </span>
                      )
                    })}
                  </span>
                }
                value={typed}
                onValueChange={setTyped}
                autoComplete="off"
                spellCheck={false}
                data-anonymize-single
              />
              {startError}
              {footer(
                mode,
                <Button
                  variant="destructive"
                  loading={start.isPending}
                  disabled={!nameMatches || start.isPending}
                  onClick={submit}
                >
                  {mode === "app"
                    ? t("confirm.restoreApp", {
                        app: chosenApp ? appLabel(chosenApp) : ""
                      })
                    : t("confirm.restoreFull")}
                </Button>
              )}
            </>
          )}

          {step === "started" && (
            <>
              {restore ? (
                <RestoreStatus restore={restore} />
              ) : (
                <div role="status">
                  <LoadingRow>{t("starting")}</LoadingRow>
                </div>
              )}
              <div className="flex justify-end">
                <Button variant="primary" onClick={onClose}>
                  {t("close")}
                </Button>
              </div>
            </>
          )}
        </div>
      </Dialog>
    </Dialog.Root>
  )
}
