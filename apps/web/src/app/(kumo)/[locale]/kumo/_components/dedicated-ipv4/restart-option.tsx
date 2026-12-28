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

/**
 * A Linux VPS picks up an address change when it restarts. While it runs,
 * this offers to restart it along with the change.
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
  if (!canRunInBulk("restart", app)) {
    return (
      <Banner
        size="sm"
        icon={<InfoIcon weight="fill" />}
        text={t("linuxNotRunning", { app: app.display_name })}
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
