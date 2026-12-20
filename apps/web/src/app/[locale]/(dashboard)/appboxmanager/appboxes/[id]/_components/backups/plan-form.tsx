"use client"

import { useId, useMemo, useState, type FormEvent } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Loader2 } from "lucide-react"
import {
  defaultBackupSettings,
  type BackupPlan,
  type BackupSettings
} from "@/api/backups/backups"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"

export interface PlanFormValues {
  name: string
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

export function PlanForm({
  plan,
  destinations,
  pending,
  error,
  onCancel,
  onSave
}: {
  /** Leave out to add a new destination. */
  plan?: BackupPlan
  /** The owner's other Appboxes that can hold backups. */
  destinations: { id: number; name: string }[]
  pending: boolean
  error?: string
  onCancel: () => void
  onSave: (values: PlanFormValues) => void
}) {
  const t = useTranslations("appboxmanager.backups.form")
  const format = useFormatter()
  const id = useId()
  const [name, setName] = useState(plan?.name ?? "")
  const [destination, setDestination] = useState(
    plan?.destination_cylo_id
      ? String(plan.destination_cylo_id)
      : destinations.length === 1
        ? String(destinations[0].id)
        : ""
  )
  const [settings, setSettings] = useState<BackupSettings>(
    () =>
      plan?.settings ??
      defaultBackupSettings(Intl.DateTimeFormat().resolvedOptions().timeZone)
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

  const minute = Number(settings.time.slice(3)) || 0
  const serverRetention = settings.retention_mode === "server"

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave({
      name: name.trim(),
      destinationCyloId: plan ? null : Number(destination),
      settings
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>{t("name")}</Label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={100}
          placeholder={t("namePlaceholder")}
        />
      </div>

      {plan ? (
        plan.destination_kind === "external" && (
          <p className="break-all text-sm text-muted-foreground">
            {plan.repository_url}
          </p>
        )
      ) : (
        <div className="space-y-2">
          <Label htmlFor={`${id}-destination`}>{t("destination")}</Label>
          <Select value={destination} onValueChange={setDestination}>
            <SelectTrigger id={`${id}-destination`}>
              <SelectValue placeholder={t("destinationPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {destinations.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  <span data-anonymize-single>{d.name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("destinationHint")}
          </p>
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{t("schedule")}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${id}-frequency`}>{t("frequency")}</Label>
            <Select
              value={settings.frequency}
              onValueChange={(value) =>
                setting("frequency", value as BackupSettings["frequency"])
              }
            >
              <SelectTrigger id={`${id}-frequency`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">{t("hourly")}</SelectItem>
                <SelectItem value="daily">{t("daily")}</SelectItem>
                <SelectItem value="weekly">{t("weekly")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {settings.frequency === "weekly" && (
            <div className="space-y-2">
              <Label htmlFor={`${id}-weekday`}>{t("day")}</Label>
              <Select
                value={String(settings.weekday)}
                onValueChange={(value) => setting("weekday", Number(value))}
              >
                <SelectTrigger id={`${id}-weekday`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {weekdays.map((day, i) => (
                    <SelectItem key={day} value={String(i + 1)}>
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`${id}-time`}>
              {settings.frequency === "hourly" ? t("minute") : t("time")}
            </Label>
            {settings.frequency === "hourly" ? (
              <Input
                id={`${id}-time`}
                type="number"
                min={0}
                max={59}
                value={minute}
                onChange={(e) =>
                  setting(
                    "time",
                    `${settings.time.slice(0, 2)}:${String(
                      Math.min(59, Math.max(0, Number(e.target.value) || 0))
                    ).padStart(2, "0")}`
                  )
                }
                required
              />
            ) : (
              <Input
                id={`${id}-time`}
                type="time"
                value={settings.time}
                onChange={(e) => setting("time", e.target.value)}
                required
              />
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${id}-timezone`}>{t("timezone")}</Label>
            <Input
              id={`${id}-timezone`}
              value={settings.timezone}
              onChange={(e) => setting("timezone", e.target.value)}
              list={`${id}-timezones`}
              required
            />
            <datalist id={`${id}-timezones`}>
              {zones.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t("scheduleHint")}</p>
      </fieldset>

      {serverRetention ? (
        <p className="text-sm text-muted-foreground">{t("serverRetention")}</p>
      ) : (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">{t("keep")}</legend>
          <div className="grid grid-cols-3 gap-3">
            {(["daily", "weekly", "monthly"] as const).map((period) => (
              <div className="space-y-2" key={period}>
                <Label htmlFor={`${id}-keep-${period}`}>
                  {t(`keep_${period}`)}
                </Label>
                <Input
                  id={`${id}-keep-${period}`}
                  type="number"
                  min={0}
                  max={KEEP_LIMITS[period]}
                  value={settings[`keep_${period}`]}
                  onChange={(e) =>
                    setting(`keep_${period}`, Number(e.target.value))
                  }
                  required
                />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {settings.frequency === "hourly"
              ? t("keepHintHourly")
              : t("keepHint")}
          </p>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={pending}
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          disabled={pending || (!plan && !destination) || !name.trim()}
        >
          {pending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {plan ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
  )
}
