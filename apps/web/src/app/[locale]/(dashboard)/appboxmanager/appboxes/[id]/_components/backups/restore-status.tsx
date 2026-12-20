"use client"

import { useFormatter, useTranslations } from "next-intl"
import { AlertTriangle, Check, CircleX, Loader2 } from "lucide-react"
import {
  RUNNING_RESTORE_STATES,
  type BackupRestore,
  type RestoreState
} from "@/api/backups/backups"
import { Badge } from "@/components/ui/badge"
import { cn, formatBytes } from "@/lib/utils"
import {
  customerPath,
  isOneOf,
  parseApiDate,
  RESTORE_ERROR_CODES,
  restoreStateClass
} from "./backup-format"

/** The steps a restore of each kind goes through, in order. */
const STEPS: Record<BackupRestore["mode"], RestoreState[]> = {
  files: ["staging", "complete"],
  app: ["staging", "ready", "restoring", "checking", "complete"],
  full: ["staging", "ready", "restoring", "checking", "complete"]
}

/**
 * Where a restore is and how it ended. Used in the restore dialog after
 * it starts and on the Backups tab while it runs.
 */
export function RestoreStatus({ restore }: { restore: BackupRestore }) {
  const t = useTranslations("appboxmanager.backups.restore")
  const format = useFormatter()
  const steps = STEPS[restore.mode]
  const active = RUNNING_RESTORE_STATES.includes(restore.state)
  const reached = steps.indexOf(restore.state)
  const done = restore.progress?.bytes_done
  const total = restore.progress?.bytes_total
  const showBytes =
    active && typeof total === "number" && total > 0 && typeof done === "number"
  const percent = showBytes ? Math.min(100, (done! / total!) * 100) : 0
  const folder = restore.result?.folder

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{t(`title.${restore.mode}`)}</h3>
        <Badge
          variant="outline"
          className={cn("text-xs", restoreStateClass(restore.state))}
        >
          {t(`state.${restore.state}`)}
        </Badge>
        {restore.run_created_at && (
          <span className="text-xs text-muted-foreground">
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
        <ol className="space-y-2">
          {steps.map((step, i) => {
            const passed = i < reached || restore.state === "complete"
            const current = i === reached && active
            return (
              <li key={step} className="flex items-center gap-2 text-sm">
                {passed ? (
                  <Check className="size-4 text-emerald-500" />
                ) : current ? (
                  <Loader2 className="size-4 animate-spin text-blue-500" />
                ) : (
                  <span className="mx-1 size-2 rounded-full bg-muted-foreground/30" />
                )}
                <span
                  className={cn(
                    !passed && !current && "text-muted-foreground",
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

      {showBytes && (
        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-xs tabular-nums text-muted-foreground">
            {t("bytes", {
              done: formatBytes(done!),
              total: formatBytes(total!)
            })}
          </p>
        </div>
      )}

      {active && restore.mode !== "files" && (
        <p className="text-xs text-muted-foreground">{t("activeHint")}</p>
      )}

      {restore.state === "complete" && (
        <div className="flex gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <div className="space-y-1">
            <p>{t(`done.${restore.mode}`)}</p>
            {folder && (
              <p>
                {t.rich("restoredTo", {
                  folder: customerPath(folder),
                  path: (chunks) => (
                    <span className="break-all font-mono">{chunks}</span>
                  )
                })}
              </p>
            )}
          </div>
        </div>
      )}

      {restore.state === "failed" && (
        <div className="flex gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm">
          <CircleX className="mt-0.5 size-4 shrink-0 text-red-600" />
          <div className="space-y-1">
            <p>
              {isOneOf(RESTORE_ERROR_CODES, restore.error_code)
                ? t(`errors.${restore.error_code}`)
                : t("errors.other", { code: restore.error_code ?? "-" })}
            </p>
            {restore.mode !== "files" && (
              <p>
                {restore.result?.rolled_back === false
                  ? t("notRolledBack")
                  : t("rolledBack")}
              </p>
            )}
          </div>
        </div>
      )}

      {restore.state === "unknown" && (
        <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>{t("unknown")}</p>
        </div>
      )}
    </div>
  )
}
