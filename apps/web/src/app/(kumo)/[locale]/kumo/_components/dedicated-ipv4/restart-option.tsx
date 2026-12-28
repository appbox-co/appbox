"use client"

import { useId } from "react"
import { useTranslations } from "next-intl"
import { Banner, Checkbox } from "@cloudflare/kumo"
import { InfoIcon } from "@phosphor-icons/react"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { canRunInBulk } from "../installed/instance-controls"

/** A checkbox with a line under its label saying what it does. */
export function CheckboxOption({
  label,
  hint,
  checked,
  onCheckedChange
}: {
  label: string
  hint: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const labelId = useId()
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <span className="flex h-lh items-center">
        <Checkbox
          checked={checked}
          onCheckedChange={(next) => onCheckedChange(next === true)}
          aria-labelledby={labelId}
        />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span id={labelId}>{label}</span>
        <span className="text-sm text-kumo-subtle">{hint}</span>
      </span>
    </label>
  )
}

/** Whether the VPS can be restarted now, by the same rules as its own page. */
export function canRestart(app: InstalledApp) {
  return canRunInBulk("restart", app)
}

/**
 * The message for a Linux VPS that can't be restarted now: a stopped one gets
 * the change when it starts, and one that is busy or frozen needs a restart
 * afterwards.
 */
export function noRestartKey(app: InstalledApp) {
  return app.status === "offline" || app.status === "inactive"
    ? "linuxNotRunning"
    : "linuxRestartNote"
}

/**
 * A Linux VPS picks up an address change when it restarts. While it can be
 * restarted, this offers to do that along with the change.
 */
export function RestartOption({
  app,
  checked,
  onCheckedChange
}: {
  app: InstalledApp
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const t = useTranslations("kumo.ipv4")
  if (!canRestart(app)) {
    return (
      <Banner
        size="sm"
        icon={<InfoIcon weight="fill" />}
        text={t(noRestartKey(app), { app: app.display_name })}
      />
    )
  }
  return (
    <CheckboxOption
      label={t("restartNow", { app: app.display_name })}
      hint={t("restartNowHint")}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  )
}
