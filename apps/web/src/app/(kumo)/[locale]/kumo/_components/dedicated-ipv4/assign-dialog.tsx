"use client"

import { useId, useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Button, Checkbox, Select } from "@cloudflare/kumo"
import { InfoIcon, WarningCircleIcon } from "@phosphor-icons/react"
import type { CyloSummary } from "@/api/cylos/cylos"
import type { DedicatedIpv4Address } from "@/api/dedicated-ipv4/dedicated-ipv4"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { ActionDialog } from "../ui/actions-dialog"
import { AppIcon } from "../ui/app-icon"
import {
  APP_KIND_KEYS,
  appKind,
  canHoldAddress,
  primaryOf,
  type AddressTarget
} from "./logic"

/** Appboxes the API refuses to assign to. */
export const UNAVAILABLE_APPBOX_STATUSES = new Set(["suspended", "migrating"])

export interface AssignRequest {
  id: number
  cyloId: number
  /** One app on the Appbox; left out for all its apps. */
  instanceId?: number
  primary: boolean
}

interface AssignDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The address to assign. Without it, the dialog asks which free one. */
  address?: DedicatedIpv4Address
  /** Every address the customer owns. */
  all: readonly DedicatedIpv4Address[]
  appboxes: readonly CyloSummary[]
  /** Every app the customer has installed. */
  apps: readonly InstalledApp[]
  /** Assign to this Appbox, without asking which. */
  cyloId?: number
  /** Assign to this app alone, without asking what for. */
  app?: InstalledApp
  pending: boolean
  /** Why the last attempt failed. */
  error?: string
  onAssign: (request: AssignRequest) => void
}

/**
 * Assigns a dedicated address: to an Appbox for all its apps, or to one app
 * on it. Mount it again (a new `key`) each time it opens, so it starts empty.
 */
export function AssignDialog({
  open,
  onOpenChange,
  address,
  all,
  appboxes,
  apps,
  cyloId: fixedCyloId,
  app: fixedApp,
  pending,
  error,
  onAssign
}: AssignDialogProps) {
  const t = useTranslations("kumo.ipv4")
  const tCommon = useTranslations("kumo.common")
  const free = all.filter(
    (a) => a.cylo_id === null && !a.removal_pending && !a.suspended
  )
  const [addressId, setAddressId] = useState<string | null>(
    address ? String(address.id) : free.length === 1 ? String(free[0].id) : null
  )
  const [cyloValue, setCyloValue] = useState<string | null>(() => {
    const preset = fixedApp?.cylo_id ?? fixedCyloId
    return preset !== undefined ? String(preset) : null
  })
  const [scope, setScope] = useState<"all" | "one">(fixedApp ? "one" : "all")
  const [appValue, setAppValue] = useState<string | null>(
    fixedApp ? String(fixedApp.id) : null
  )
  const [primary, setPrimary] = useState(false)
  const useForId = useId()
  const primaryId = useId()

  const cyloId = cyloValue !== null ? Number(cyloValue) : null
  const appbox = appboxes.find((c) => c.id === cyloId)
  const appboxUnavailable =
    !!appbox && UNAVAILABLE_APPBOX_STATUSES.has(appbox.status)
  const appsHere = apps.filter(
    (candidate) => candidate.cylo_id === cyloId && canHoldAddress(candidate)
  )
  const chosenApp =
    scope === "one"
      ? (fixedApp ??
        appsHere.find((candidate) => String(candidate.id) === appValue))
      : undefined

  const target: AddressTarget | null =
    cyloId === null || (scope === "one" && !chosenApp)
      ? null
      : { cylo_id: cyloId, instance_id: chosenApp?.id ?? null }
  const targetName = chosenApp?.display_name ?? appbox?.name ?? ""
  const currentPrimary = target ? primaryOf(all, target) : undefined
  const kind = chosenApp ? appKind(chosenApp) : null

  const chosenAddress =
    address ?? free.find((candidate) => String(candidate.id) === addressId)
  const ready = !!chosenAddress && !!target && !appboxUnavailable

  const title = address
    ? t("assignTitle", { address: address.address })
    : fixedApp
      ? t("assignToAppTitle", { app: fixedApp.display_name })
      : t("assignAddress")

  return (
    <ActionDialog
      open={open}
      onOpenChange={(next) => !pending && onOpenChange(next)}
      title={title}
      description={t("assignDescription")}
      error={error}
      cancelLabel={tCommon("cancel")}
      cancelDisabled={pending}
      onCancel={() => onOpenChange(false)}
      confirmLabel={t("assign")}
      confirmLoading={pending}
      confirmDisabled={!ready || pending}
      onConfirm={() => {
        if (!ready || !chosenAddress || !target) return
        onAssign({
          id: chosenAddress.id,
          cyloId: target.cylo_id,
          ...(target.instance_id !== null && {
            instanceId: target.instance_id
          }),
          primary: !!currentPrimary && primary
        })
      }}
    >
      <div className="grid grid-cols-1 gap-5">
        {!address &&
          (free.length > 0 ? (
            <Select
              label={t("address")}
              className="w-full"
              placeholder={t("chooseAddress")}
              value={addressId}
              onValueChange={(value) => value !== null && setAddressId(value)}
              renderValue={(value) => (
                <span className="font-mono text-[0.9em]">
                  {free.find((a) => String(a.id) === value)?.address}
                </span>
              )}
            >
              {free.map((candidate) => (
                <Select.Option key={candidate.id} value={String(candidate.id)}>
                  <span className="font-mono text-[0.9em]">
                    {candidate.address}
                  </span>
                </Select.Option>
              ))}
            </Select>
          ) : (
            <p className="text-kumo-subtle">{t("noFreeAddresses")}</p>
          ))}

        {/* With the Appbox chosen already, its Select (and the reasons it
            gives) is not shown, so a refusal needs saying here. */}
        {(fixedCyloId !== undefined || fixedApp) && appboxUnavailable && (
          <p className="text-kumo-subtle">{t("appboxUnavailableHere")}</p>
        )}

        {fixedCyloId === undefined && !fixedApp && (
          <Select
            label={t("appbox")}
            className="w-full"
            placeholder={t("chooseAppbox")}
            description={t("amsterdamOnly")}
            value={cyloValue}
            onValueChange={(value) => {
              if (value === null) return
              setCyloValue(value)
              setAppValue(null)
              setPrimary(false)
            }}
            renderValue={(value) =>
              appboxes.find((c) => String(c.id) === value)?.name
            }
          >
            {appboxes.map((candidate) => {
              const reason = !candidate.dedicated_ipv4_available
                ? t("appboxOutsideAmsterdam")
                : UNAVAILABLE_APPBOX_STATUSES.has(candidate.status)
                  ? t("appboxUnavailable")
                  : null
              return (
                <Select.Option
                  key={candidate.id}
                  value={String(candidate.id)}
                  disabled={!!reason}
                >
                  <span className="flex items-baseline gap-1.5">
                    <span>{candidate.name}</span>
                    {reason && (
                      <span className="text-kumo-subtle">{reason}</span>
                    )}
                  </span>
                </Select.Option>
              )
            })}
          </Select>
        )}

        {!fixedApp && (
          <div className="grid gap-2">
            <span className="text-base font-medium" id={useForId}>
              {t("useFor")}
            </span>
            <div
              className="flex w-fit gap-1.5"
              role="group"
              aria-labelledby={useForId}
            >
              {(["all", "one"] as const).map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={scope === value ? "primary" : "secondary"}
                  aria-pressed={scope === value}
                  onClick={() => {
                    setScope(value)
                    setPrimary(false)
                  }}
                >
                  {value === "all" ? t("allApps") : t("oneApp")}
                </Button>
              ))}
            </div>
            <p className="text-sm text-kumo-subtle">
              {scope === "all" ? t("useAllHint") : t("useOneHint")}
            </p>
          </div>
        )}

        {scope === "one" &&
          !fixedApp &&
          cyloId !== null &&
          (appsHere.length > 0 ? (
            <Select
              label={t("app")}
              className="w-full"
              placeholder={t("chooseApp")}
              value={appValue}
              onValueChange={(value) => {
                if (value === null) return
                setAppValue(value)
                setPrimary(false)
              }}
              renderValue={(value) => {
                const candidate = appsHere.find((a) => String(a.id) === value)
                return candidate ? <AppOption app={candidate} /> : null
              }}
            >
              {appsHere.map((candidate) => (
                <Select.Option key={candidate.id} value={String(candidate.id)}>
                  <AppOption app={candidate} />
                </Select.Option>
              ))}
            </Select>
          ) : (
            <p className="text-kumo-subtle">{t("noApps")}</p>
          ))}

        {target &&
          (kind === "linux-vps" ? (
            <Banner
              variant="alert"
              icon={<WarningCircleIcon weight="fill" />}
              text={t("linuxRestartNote")}
            />
          ) : (
            <Banner
              size="sm"
              icon={<InfoIcon weight="fill" />}
              text={
                kind === "docker"
                  ? t("timingDocker", { app: targetName })
                  : kind === "windows-vps"
                    ? t("timingWindows", { app: targetName })
                    : t("timingAll")
              }
            />
          ))}

        {target && (
          <div className="grid gap-1.5">
            {currentPrimary ? (
              <label className="flex cursor-pointer items-start gap-2.5">
                <span className="flex h-lh items-center">
                  <Checkbox
                    checked={primary}
                    onCheckedChange={(checked) => setPrimary(checked === true)}
                    aria-labelledby={primaryId}
                  />
                </span>
                <span className="grid min-w-0 gap-0.5">
                  <span id={primaryId}>{t("makePrimaryLabel")}</span>
                  <span className="text-sm text-kumo-subtle">
                    {t("makePrimaryHint", {
                      target: targetName,
                      current: currentPrimary.address
                    })}
                  </span>
                </span>
              </label>
            ) : (
              <p className="text-kumo-subtle">
                {t("firstIsPrimary", { target: targetName })}
              </p>
            )}
            {/* Its apps start connecting out from this address. */}
            {!appboxUnavailable && (!currentPrimary || primary) && (
              <p className="text-kumo-subtle">
                {t("disconnects", { target: targetName })}
              </p>
            )}
            {/* Not said for a first address: the server's shared address keeps
                serving the web addresses while DNS updates. */}
            {!appboxUnavailable &&
              currentPrimary &&
              primary &&
              target.instance_id === null && (
                <p className="text-kumo-subtle">{t("primaryWebMove")}</p>
              )}
          </div>
        )}
      </div>
    </ActionDialog>
  )
}

/** An app as the app pickers show it: icon, name and kind. */
export function AppOption({ app }: { app: InstalledApp }) {
  const t = useTranslations("kumo.ipv4")
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AppIcon icon={app.icon_image} name={app.display_name} />
      <span className="truncate">{app.display_name}</span>
      <span className="shrink-0 text-kumo-subtle">
        {t(APP_KIND_KEYS[appKind(app)])}
      </span>
    </span>
  )
}
