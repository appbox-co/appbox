"use client"

import { useRef, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Badge, Button, Checkbox, cn, Radio, Table } from "@cloudflare/kumo"
import {
  ArrowCounterClockwiseIcon,
  ArrowLeftIcon,
  CaretRightIcon,
  HardDrivesIcon,
  LockSimpleIcon,
  PauseIcon,
  PencilSimpleIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  XIcon
} from "@phosphor-icons/react"
import type {
  BackupRestore,
  BackupRunState,
  RestoreMode,
  RestoreState
} from "@/api/backups/backups"
import { FileTypeIcon } from "../appbox/file-icon"
import { path, RestoreStatus } from "../backups/restore-status"
import { Panel } from "../ui/panel"
import { Stage, useSceneScript } from "./scene"

const FROM = "ada"
const TO = "bob"
/** The backup made while the scene runs, then the scheduled ones before it. */
const NEW_RUN = "2026-12-30T14:12:00Z"
const EARLIER = ["2026-12-30T03:00:00Z", "2026-12-29T03:00:00Z"]
const FOLDER = "storage/Restored/2026-12-30 14.12"
const FOLDERS = ["Books", "Documents", "Movies", "Photos"]
const PICKED = "Photos"

const WIRE = "M158 50 L 462 50"

type Step = "choose" | "files" | "started"
type Press = "run" | "restore" | "next" | "submit" | "close"

function RunBadge({ state }: { state: BackupRunState }) {
  const t = useTranslations("appboxmanager.backups")
  return (
    <Badge
      variant={state === "complete" ? "success" : "warning"}
      appearance="dot"
    >
      {t(`runState.${state}`)}
    </Badge>
  )
}

function Packets({ back }: { back: boolean }) {
  return (
    <g className="ks-traffic">
      {[0, 0.45, 0.9, 1.35, 1.8].map((phase) => (
        <circle key={phase} className="ks-pkt" r="4">
          <animateMotion
            path={WIRE}
            dur="2.25s"
            begin={`${-phase}s`}
            repeatCount="indefinite"
            {...(back
              ? { keyPoints: "1;0", keyTimes: "0;1", calcMode: "linear" }
              : {})}
          />
        </circle>
      ))}
    </g>
  )
}

/** The Backups tab making a backup and restoring from it, under a diagram of the two Appboxes. */
export function BackupsScene() {
  const t = useTranslations("appboxmanager.backups")
  const tHome = useTranslations("kumo.home")
  const format = useFormatter()
  const dateTime = (value: string) =>
    format.dateTime(new Date(value), {
      timeZone: "UTC",
      dateStyle: "medium",
      timeStyle: "short"
    })
  const sceneRef = useRef<HTMLDivElement>(null)
  const [run, setRun] = useState<{ at: string; state: BackupRunState }>({
    at: EARLIER[0],
    state: "complete"
  })
  const [points, setPoints] = useState(EARLIER)
  const [dialog, setDialog] = useState(false)
  const [step, setStep] = useState<Step>("choose")
  const [picked, setPicked] = useState(false)
  const [restore, setRestore] = useState<RestoreState | null>(null)
  const [pressed, setPressed] = useState<Press | null>(null)

  useSceneScript(sceneRef, async (sleep) => {
    const press = async (button: Press) => {
      setPressed(button)
      await sleep(160)
      setPressed(null)
    }
    for (;;) {
      await sleep(2600)
      await press("run")
      for (const [state, ms] of [
        ["queued", 900],
        ["capturing", 1300],
        ["uploading", 3600],
        ["verifying", 1100]
      ] as const) {
        setRun({ at: NEW_RUN, state })
        await sleep(ms)
      }
      setRun({ at: NEW_RUN, state: "complete" })
      setPoints([NEW_RUN, ...EARLIER])
      await sleep(2200)
      await press("restore")
      setStep("choose")
      setPicked(false)
      setDialog(true)
      await sleep(2400)
      await press("next")
      setStep("files")
      await sleep(1000)
      setPicked(true)
      await sleep(1300)
      await press("submit")
      setRestore("staging")
      setStep("started")
      await sleep(3200)
      setRestore("complete")
      await sleep(3000)
      await press("close")
      setDialog(false)
      setRestore(null)
      await sleep(400)
      setRun({ at: EARLIER[0], state: "complete" })
      setPoints(EARLIER)
    }
  })

  const running = run.state !== "complete"
  const status: BackupRestore | null = restore && {
    id: "restore",
    run_id: "run",
    plan_id: null,
    mode: "files",
    selection: {},
    state: restore,
    error_code: null,
    progress: null,
    result: restore === "complete" ? { folder: FOLDER } : null,
    created_at: NEW_RUN,
    updated_at: null,
    finished_at: null,
    run_created_at: NEW_RUN
  }

  return (
    <Stage width={620} height={640} sceneRef={sceneRef}>
      <svg viewBox="0 0 620 640" className="ks-graph">
        <path className="ks-wire ks-bridge" d={WIRE} />
        {run.state === "uploading" && <Packets key="up" back={false} />}
        {restore === "staging" && <Packets key="down" back />}
      </svg>
      {[
        { name: FROM, x: 120 },
        { name: TO, x: 500 }
      ].map((appbox) => (
        <div
          key={appbox.name}
          className="ks-hub"
          style={{ left: appbox.x, top: 62 }}
        >
          <span className="ks-ic">
            <span className="ks-logo-box" />
          </span>
          {appbox.name}
        </div>
      ))}
      <span
        className="ks-wtag ks-brand flex items-center gap-1"
        style={{ left: 310, top: 50 }}
      >
        <LockSimpleIcon size={11} weight="bold" />
        {tHome("tagEncrypted")}
      </span>

      <div
        className="ks-abs ks-pagecard"
        style={{ left: 10, top: 130, width: 600 }}
      >
        <Panel
          title={t("destinations")}
          count={1}
          action={
            <Button size="sm" icon={PlusIcon}>
              {t("add")}
            </Button>
          }
          flush
        >
          <div className="flex flex-col gap-3 px-4 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-kumo-base text-kumo-subtle ring ring-kumo-hairline">
                <HardDrivesIcon size={16} />
              </span>
              <div className="grid min-w-0 gap-0.5">
                <span className="font-medium">{tHome("backupPlanName")}</span>
                <p className="text-sm text-kumo-subtle">
                  {t.rich("plan.to", {
                    name: TO,
                    appbox: (chunks) => (
                      <span className="font-medium text-kumo-default">
                        {chunks}
                      </span>
                    )
                  })}
                </p>
                <p className="text-sm text-kumo-subtle">
                  {t("schedule.daily", { time: "03:00" })} · Europe/Amsterdam ·{" "}
                  {t("plan.keeps", { daily: 7, weekly: 4, monthly: 3 })}
                </p>
                <p className="flex items-center gap-2 text-sm text-kumo-subtle">
                  {t("plan.last", { time: dateTime(run.at) })}
                  <RunBadge state={run.state} />
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="primary"
                icon={PlayIcon}
                disabled={running}
                className={cn(pressed === "run" && "ks-press")}
              >
                {t("plan.run")}
              </Button>
              <Button size="sm" icon={PauseIcon}>
                {t("plan.pause")}
              </Button>
              <Button size="sm" icon={PencilSimpleIcon}>
                {t("plan.edit")}
              </Button>
              <Button
                size="sm"
                variant="secondary-destructive"
                icon={TrashIcon}
              >
                {t("plan.remove")}
              </Button>
            </div>
          </div>
        </Panel>
        <Panel title={t("points")} count={points.length} flush>
          <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
            {t("pointsHint")}
          </p>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>{t("col.started")}</Table.Head>
                <Table.Head>{t("col.destination")}</Table.Head>
                <Table.Head />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {points.map((point) => (
                <Table.Row
                  key={point}
                  className={cn(point === NEW_RUN && "ks-rowin")}
                >
                  <Table.Cell className="whitespace-nowrap">
                    {dateTime(point)}
                  </Table.Cell>
                  <Table.Cell>{tHome("backupPlanName")}</Table.Cell>
                  <Table.Cell className="text-right">
                    <Button
                      size="sm"
                      icon={ArrowCounterClockwiseIcon}
                      disabled={running}
                      className={cn(
                        pressed === "restore" && point === NEW_RUN && "ks-press"
                      )}
                    >
                      {t("restoreButton")}
                    </Button>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </Panel>
        <div className={cn("ks-backdrop", !dialog && "ks-off")} />
      </div>

      {/* Centred, as the dashboard's dialogs are */}
      <div
        className={cn(
          "ks-abs ks-dialog-pos inset-0 flex items-center justify-center",
          !dialog && "ks-closed"
        )}
      >
        <div className="ks-lift grid w-[512px] grid-cols-1 gap-5 rounded-xl bg-kumo-base px-6 py-5 text-kumo-default">
          <div className="grid grid-cols-1 gap-1.5">
            <h2 className="text-lg font-semibold">
              {t("restore.dialogTitle")}
            </h2>
            <p className="text-kumo-subtle">
              {t("restore.dialogDescription", {
                time: dateTime(NEW_RUN),
                destination: tHome("backupPlanName")
              })}
            </p>
          </div>
          {step === "choose" && (
            <>
              <Radio.Group
                legend={t("restore.chooseLabel")}
                appearance="card"
                value={"files" satisfies RestoreMode}
              >
                {(["files", "app", "full"] as const).map((value) => (
                  <Radio.Item
                    key={value}
                    value={value}
                    label={t(`restore.mode.${value}.title`)}
                    description={t(`restore.mode.${value}.description`)}
                  />
                ))}
              </Radio.Group>
              <div className="flex justify-end gap-2">
                <Button>{t("restore.cancel")}</Button>
                <Button
                  variant="primary"
                  className={cn(pressed === "next" && "ks-press")}
                >
                  {t("restore.next")}
                </Button>
              </div>
            </>
          )}
          {step === "files" && (
            <>
              <FilePicker picked={picked} />
              <p className="rounded-lg bg-kumo-tint px-3 py-2">
                {t.rich("restore.filesWhere", { folder: `${FOLDER}/`, path })}
              </p>
              <div className="flex justify-end gap-2">
                <Button icon={ArrowLeftIcon}>{t("restore.back")}</Button>
                <Button
                  variant="primary"
                  disabled={!picked}
                  className={cn(pressed === "submit" && "ks-press")}
                >
                  {t("restore.restoreFiles", { count: picked ? 1 : 0 })}
                </Button>
              </div>
            </>
          )}
          {step === "started" && (
            <>
              {status && <RestoreStatus restore={status} />}
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  className={cn(pressed === "close" && "ks-press")}
                >
                  {t("restore.close")}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </Stage>
  )
}

/** The restore dialog's file picker, open at the Appbox's storage folder. */
function FilePicker({ picked }: { picked: boolean }) {
  const t = useTranslations("appboxmanager.backups.picker")
  const crumbs = [t("top"), t("home"), "storage"]
  return (
    <div className="grid grid-cols-1 gap-3">
      <nav className="flex items-center gap-0.5">
        {crumbs.map((crumb, index) => (
          <span key={crumb} className="flex items-center gap-0.5">
            {index > 0 && (
              <CaretRightIcon size={12} className="shrink-0 text-kumo-subtle" />
            )}
            <Button size="sm" variant="ghost">
              {crumb}
            </Button>
          </span>
        ))}
      </nav>
      <ul className="divide-y divide-kumo-hairline rounded-lg ring ring-kumo-hairline">
        {FOLDERS.map((name) => (
          <li key={name} className="flex items-center gap-3 px-3 py-2">
            <Checkbox
              checked={picked && name === PICKED}
              aria-label={t("select", { name })}
            />
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <FileTypeIcon name={name} type="dir" className="shrink-0" />
              {name}
            </span>
          </li>
        ))}
      </ul>
      <div className="grid gap-2">
        <div className="flex h-[26px] items-center justify-between gap-2">
          <p className="font-medium">
            {t("selectedCount", { count: picked ? 1 : 0 })}
          </p>
          {picked && (
            <Button size="sm" variant="ghost">
              {t("clear")}
            </Button>
          )}
        </div>
        <ul className="flex h-7 gap-1.5">
          {picked && (
            <li className="flex items-center gap-1 rounded-md bg-kumo-tint py-0.5 pr-1 pl-2 text-sm">
              <span className="font-mono text-[0.9em]">{`${t("home")}/storage/${PICKED}`}</span>
              <Button
                size="xs"
                variant="ghost"
                shape="square"
                icon={XIcon}
                aria-label={t("unselect", { name: PICKED })}
              />
            </li>
          )}
        </ul>
      </div>
    </div>
  )
}
