"use client"

import { useId, useMemo, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Input, Select } from "@cloudflare/kumo"
import {
  defaultBackupSettings,
  type BackupPlan,
  type BackupSettings
} from "@/api/backups/backups"
import { ActionDialog } from "../ui/actions-dialog"

export interface PlanValues {
  name: string
  /** For a new destination only. */
  destinationCyloId: number | null
  settings: BackupSettings
}

const KEEP_LIMITS = { daily: 365, weekly: 520, monthly: 120 } as const

/** Every IANA zone the browser knows, for the timezone suggestions. */
function timezones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone")
  } catch {
    return ["UTC"]
  }
}

/**
 * Adds a backup destination, or changes a plan's name, schedule and
 * retention. Mount it again (a new `key`) each time it opens, so it starts
 * from the plan.
 */
export function PlanDialog({
  open,
  onOpenChange,
  cyloId,
  plan,
  destinations,
  pending,
  error,
  onSave
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The Appbox the plan backs up. */
  cyloId: number
  /** Leave out to add a new destination. */
  plan?: BackupPlan
  /** The owner's other Appboxes that can hold backups. */
  destinations: { id: number; name: string }[]
  pending: boolean
  error?: string
  onSave: (values: PlanValues) => void
}) {
  const t = useTranslations("appboxmanager.backups.form")
  const format = useFormatter()
  const id = useId()
  const [name, setName] = useState(plan?.name ?? "")
  const [destination, setDestination] = useState<string | null>(
    destinations.length === 1 ? String(destinations[0].id) : null
  )
  const [settings, setSettings] = useState<BackupSettings>(
    () =>
      plan?.settings ??
      defaultBackupSettings(
        cyloId,
        Intl.DateTimeFormat().resolvedOptions().timeZone
      )
  )
  const zones = useMemo(() => timezones(), [])
  const weekdays = useMemo(
    () =>
      // 1 January 2024 was a Monday.
      Array.from({ length: 7 }, (_, i) =>
        format.dateTime(new Date(2024, 0, 1 + i), { weekday: "long" })
      ),
    [format]
  )

  const setting = <K extends keyof BackupSettings>(
    key: K,
    value: BackupSettings[K]
  ) => setSettings((s) => ({ ...s, [key]: value }))

  const frequencies = {
    hourly: t("hourly"),
    daily: t("daily"),
    weekly: t("weekly")
  } as const
  // ActionDialog is not a form, so the fields' own limits are checked here,
  // as the browser checks them in the current design's form.
  const keepValid = (["daily", "weekly", "monthly"] as const).every(
    (period) => {
      const value = settings[`keep_${period}`]
      return (
        Number.isInteger(value) && value >= 0 && value <= KEEP_LIMITS[period]
      )
    }
  )
  const ready =
    !!name.trim() &&
    (!!plan || destination !== null) &&
    /^\d{2}:\d{2}$/.test(settings.time) &&
    !!settings.timezone.trim() &&
    keepValid

  return (
    <ActionDialog
      open={open}
      onOpenChange={(next) => !pending && onOpenChange(next)}
      wide
      title={plan ? t("editTitle") : t("addTitle")}
      description={t("description")}
      error={error}
      cancelLabel={t("cancel")}
      cancelDisabled={pending}
      onCancel={() => onOpenChange(false)}
      confirmLabel={plan ? t("save") : t("add")}
      confirmLoading={pending}
      confirmDisabled={!ready || pending}
      onConfirm={() =>
        ready &&
        onSave({
          name: name.trim(),
          destinationCyloId: plan ? null : Number(destination),
          settings
        })
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <Input
          label={t("name")}
          value={name}
          onValueChange={setName}
          required
          maxLength={100}
          placeholder={t("namePlaceholder")}
        />

        {!plan && (
          <Select
            label={t("destination")}
            className="w-full"
            placeholder={t("destinationPlaceholder")}
            description={t("destinationHint")}
            value={destination}
            onValueChange={(value) => value !== null && setDestination(value)}
            renderValue={(value) => (
              <span data-anonymize-single>
                {destinations.find((d) => String(d.id) === value)?.name}
              </span>
            )}
          >
            {destinations.map((d) => (
              <Select.Option key={d.id} value={String(d.id)}>
                <span data-anonymize-single>{d.name}</span>
              </Select.Option>
            ))}
          </Select>
        )}

        <fieldset className="grid gap-3">
          <legend className="mb-3 font-medium">{t("schedule")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label={t("frequency")}
              className="w-full"
              value={settings.frequency}
              onValueChange={(value) =>
                value !== null &&
                setting("frequency", value as BackupSettings["frequency"])
              }
              renderValue={(value) => frequencies[value]}
            >
              {(["hourly", "daily", "weekly"] as const).map((value) => (
                <Select.Option key={value} value={value}>
                  {frequencies[value]}
                </Select.Option>
              ))}
            </Select>

            {settings.frequency === "weekly" && (
              <Select
                label={t("day")}
                className="w-full"
                value={String(settings.weekday)}
                onValueChange={(value) =>
                  value !== null && setting("weekday", Number(value))
                }
                renderValue={(value) => weekdays[Number(value) - 1]}
              >
                {weekdays.map((day, i) => (
                  <Select.Option key={day} value={String(i + 1)}>
                    {day}
                  </Select.Option>
                ))}
              </Select>
            )}

            {settings.frequency === "hourly" ? (
              <Input
                label={t("minute")}
                type="number"
                min={0}
                max={59}
                value={String(Number(settings.time.slice(3)) || 0)}
                onValueChange={(value) =>
                  setting(
                    "time",
                    `${settings.time.slice(0, 2)}:${String(
                      Math.min(59, Math.max(0, Number(value) || 0))
                    ).padStart(2, "0")}`
                  )
                }
                required
              />
            ) : (
              <Input
                label={t("time")}
                type="time"
                value={settings.time}
                onValueChange={(value) => setting("time", value)}
                required
              />
            )}

            <Input
              label={t("timezone")}
              value={settings.timezone}
              onValueChange={(value) => setting("timezone", value)}
              list={`${id}-timezones`}
              required
            />
            <datalist id={`${id}-timezones`}>
              {zones.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
          </div>
          <p className="text-sm text-kumo-subtle">{t("scheduleHint")}</p>
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="mb-3 font-medium">{t("keep")}</legend>
          <div className="grid grid-cols-3 gap-3">
            {(["daily", "weekly", "monthly"] as const).map((period) => (
              <Input
                key={period}
                label={t(`keep_${period}`)}
                type="number"
                min={0}
                max={KEEP_LIMITS[period]}
                value={String(settings[`keep_${period}`])}
                onValueChange={(value) =>
                  setting(`keep_${period}`, Number(value))
                }
                required
              />
            ))}
          </div>
          <p className="text-sm text-kumo-subtle">
            {settings.frequency === "hourly"
              ? t("keepHintHourly")
              : t("keepHint")}
          </p>
        </fieldset>
      </div>
    </ActionDialog>
  )
}
