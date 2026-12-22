"use client"

import type { ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Badge, Banner, Loader } from "@cloudflare/kumo"
import {
  CheckCircleIcon,
  CheckIcon,
  WarningCircleIcon,
  XCircleIcon
} from "@phosphor-icons/react"
import {
  RUNNING_RESTORE_STATES,
  type BackupRestore,
  type RestoreState
} from "@/api/backups/backups"
import {
  isOneOf,
  parseApiDate,
  RESTORE_ERROR_CODES,
  RESTORE_STEPS
} from "@/lib/backup-format"
import { cn, formatBytes } from "@/lib/utils"

/**
 * Shows the `<path>` part of a message. Left to right in every language, or a
 * final "/" moves to the front in Arabic.
 */
export const path = (chunks: ReactNode) => (
  <span dir="ltr" className="font-mono text-[0.9em] break-all">
    {chunks}
  </span>
)

function RestoreStateBadge({ state }: { state: RestoreState }) {
  const t = useTranslations("appboxmanager.backups.restore")
  // Running states are warnings, as Kumo shows an app that is changing.
  const variant =
    state === "complete" ? "success" : state === "failed" ? "error" : "warning"
  return (
    <Badge variant={variant} appearance="dot">
      {t(`state.${state}`)}
    </Badge>
  )
}

/**
 * Where a restore is and how it ended. Shown in the restore dialog after it
 * starts, and on the Backups tab while it runs and for a day after.
 */
export function RestoreStatus({ restore }: { restore: BackupRestore }) {
  const t = useTranslations("appboxmanager.backups.restore")
  const tCommon = useTranslations("kumo.common")
  const format = useFormatter()
  const steps = RESTORE_STEPS[restore.mode]
  const active = RUNNING_RESTORE_STATES.includes(restore.state)
  const reached = steps.indexOf(restore.state)
  // The host reports the size when the download starts, then how much it has
  // downloaded about every 10 seconds.
  const downloading =
    active && restore.progress?.phase === "downloading"
      ? restore.progress
      : undefined
  const total = downloading?.bytes_total
  const done = downloading?.bytes_done ?? 0
  // e.g. "storage/Restored/2026-12-20 03.00"
  const folder = restore.result?.folder

  return (
    <div className="grid grid-cols-1 gap-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="font-semibold">{t(`title.${restore.mode}`)}</h3>
        <RestoreStateBadge state={restore.state} />
        {restore.run_created_at && (
          <span className="text-kumo-subtle">
            {t("from", {
              time: format.dateTime(parseApiDate(restore.run_created_at), {
                dateStyle: "medium",
                timeStyle: "short"
              })
            })}
          </span>
        )}
      </div>

      {restore.state !== "failed" && restore.state !== "unknown" && (
        <ol className="grid gap-2">
          {steps.map((step, i) => {
            const passed = i < reached || restore.state === "complete"
            const current = i === reached && active
            return (
              <li key={step} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-4 shrink-0 items-center justify-center"
                >
                  {passed ? (
                    <CheckIcon size={16} className="text-kumo-success" />
                  ) : current ? (
                    <Loader size="sm" aria-label={tCommon("loading")} />
                  ) : (
                    <span className="size-1.5 rounded-full bg-kumo-line" />
                  )}
                </span>
                <span
                  className={cn(
                    !passed && !current && "text-kumo-subtle",
                    current && "font-medium"
                  )}
                >
                  {t(`step.${restore.mode}.${step}`)}
                </span>
              </li>
            )
          })}
        </ol>
      )}

      {typeof total === "number" && total > 0 && (
        <p className="text-kumo-subtle tabular-nums">
          {done > 0
            ? t("downloaded", {
                done: formatBytes(done),
                total: formatBytes(total)
              })
            : t("downloading", { total: formatBytes(total) })}
        </p>
      )}

      {active && restore.mode !== "files" && (
        <p className="text-kumo-subtle">{t("activeHint")}</p>
      )}

      {restore.state === "complete" && (
        <Banner
          icon={<CheckCircleIcon weight="fill" className="text-kumo-success" />}
          title={t(`done.${restore.mode}`)}
          description={
            folder &&
            t.rich(restore.mode === "full" ? "restoredToFull" : "restoredTo", {
              folder,
              path
            })
          }
        />
      )}

      {restore.state === "failed" && (
        <Banner
          role="alert"
          variant="error"
          icon={<XCircleIcon weight="fill" />}
          title={
            isOneOf(RESTORE_ERROR_CODES, restore.error_code)
              ? t(`errors.${restore.error_code}`)
              : t("errors.other", { code: restore.error_code ?? "-" })
          }
          // A rollback that fails ends as `unknown`, not here.
          description={restore.mode !== "files" ? t("rolledBack") : undefined}
        />
      )}

      {restore.state === "unknown" && (
        <Banner
          variant="alert"
          icon={<WarningCircleIcon weight="fill" />}
          text={t("unknown")}
        />
      )}
    </div>
  )
}
