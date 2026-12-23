"use client"

import { useId, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Network,
  ShoppingCart,
  Star,
  Unlink
} from "lucide-react"
import { toast } from "sonner"
import { ApiError } from "@/api/client"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import {
  useAssignDedicatedIpv4,
  useMakeDedicatedIpv4Primary,
  useMyDedicatedIpv4,
  useUnassignDedicatedIpv4,
  type DedicatedIpv4Address,
  type DedicatedIpv4Change
} from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import { useInstalledApps } from "@/api/installed-apps/hooks/use-installed-apps"
// Shared with the Kumo dashboard on purpose, so both follow the same rules.
import {
  appKind,
  canHoldAddress,
  isPrimaryLocked,
  primaryOf,
  sortAddresses,
  type AddressTarget
} from "@/app/(kumo)/[locale]/kumo/_components/dedicated-ipv4/logic"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { ROUTES } from "@/constants/routes"
import { Link } from "@/i18n/routing"
import { cn } from "@/lib/utils"

/** WHMCS lists the addons a customer can order, per service, here. */
const ORDER_URL = "https://billing.appbox.co/cart.php?gid=addons"

const DOCS_URL = "/docs/platform/dedicated-ipv4"

const KIND_KEYS = {
  docker: "kindDocker",
  "linux-vps": "kindLinuxVps",
  "windows-vps": "kindWindowsVps"
} as const

/** Appboxes the API refuses to assign to. */
const UNAVAILABLE_STATUSES = new Set(["suspended", "migrating"])

interface PendingAction {
  kind: "assign" | "primary" | "unassign"
  address: DedicatedIpv4Address
  /** Taken when the dialog opens, so the text holds while it closes. */
  currentPrimary?: string
}

/** The API answers 403 while dedicated IPv4 is closed for this account. */
function isClosed(error: unknown) {
  return error instanceof ApiError && error.status === 403
}

/** The API's own message for a refusal (4xx), else undefined. */
function refusalMessage(error: unknown) {
  if (!(error instanceof ApiError)) return undefined
  if (error.status < 400 || error.status >= 500) return undefined
  return error.message || undefined
}

export function DedicatedIpv4BuyButton() {
  const t = useTranslations("appboxmanager.dedicatedIpv4")
  const { error } = useMyDedicatedIpv4()
  // Billing won't allocate an address while the feature is closed.
  if (isClosed(error)) return null
  return (
    <Button size="sm" className="w-full sm:w-auto" asChild>
      <a href={ORDER_URL} target="_blank" rel="noreferrer">
        <ShoppingCart className="mr-1.5 size-4" />
        {t("buy")}
        <ExternalLink className="ml-1.5 size-3 opacity-70" />
      </a>
    </Button>
  )
}

/* -------------------------------------------------------------------------- */
/*  How it works                                                               */
/* -------------------------------------------------------------------------- */

function HowItWorks() {
  const t = useTranslations("appboxmanager.dedicatedIpv4")
  // The guide is only built once day 4 is on, even for admins.
  const guideLive = isNextLaunchWeekEnabled("day_4")
  const points = [
    t("useAllHint"),
    t("howOneApp"),
    t("howOutbound"),
    t("howHost"),
    t("howTiming"),
    t("linuxRestartNote"),
    t("windowsTimingNote")
  ]
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{t("howTitle")}</h2>
        {guideLive && (
          <Link
            href={DOCS_URL}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <BookOpen className="size-3.5" />
            {t("readGuide")}
          </Link>
        )}
      </div>
      <ul className="mt-3 grid gap-2 text-sm text-muted-foreground md:grid-cols-2">
        {points.map((point) => (
          <li key={point} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">{t("howLimits")}</p>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  One address                                                                */
/* -------------------------------------------------------------------------- */

function CopyAddress({ address }: { address: string }) {
  const t = useTranslations("appboxmanager.dedicatedIpv4")
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          .writeText(address)
          .then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          })
          .catch(() => toast.error(t("actionFailed")))
      }}
      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      aria-label={t("copy", { address })}
      title={t("copy", { address })}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  )
}

function AddressRow({
  address,
  appboxName,
  appName,
  linuxVps,
  primaryLocked,
  showAppbox,
  busy,
  onAction
}: {
  address: DedicatedIpv4Address
  appboxName: string
  /** The one app it belongs to; undefined when it serves all apps. */
  appName?: string
  /** It belongs to a Linux VPS, which needs a restart to pick it up. */
  linuxVps: boolean
  /** The API refuses to unassign a primary while others share it. */
  primaryLocked: boolean
  showAppbox: boolean
  busy: boolean
  onAction: (kind: PendingAction["kind"], address: DedicatedIpv4Address) => void
}) {
  const t = useTranslations("appboxmanager.dedicatedIpv4")
  const detailId = useId()
  const lockedId = useId()
  const assigned = address.cylo_id !== null
  const role = address.is_primary ? t("roleInOut") : t("roleIn")

  const status = assigned
    ? {
        label: t("statusActive"),
        className:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      }
    : address.removal_pending
      ? {
          label: t("statusRemoving"),
          className:
            "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        }
      : { label: t("statusUnassigned"), className: "" }

  let detail: React.ReactNode
  if (!assigned) {
    detail = address.removal_pending ? t("removingHint") : t("unassignedHint")
  } else {
    detail = (
      <>
        {showAppbox && (
          <>
            {t.rich("assignedTo", {
              name: appboxName,
              appbox: (chunks) => (
                <Link
                  href={ROUTES.APPBOX_DETAIL(address.cylo_id!)}
                  className="font-medium text-foreground hover:underline"
                >
                  <span data-anonymize-single>{chunks}</span>
                </Link>
              )
            })}
            {" · "}
          </>
        )}
        {address.instance_id !== null ? (
          <Link
            href={ROUTES.INSTALLED_APP_DETAIL(address.instance_id)}
            className="font-medium text-foreground hover:underline"
          >
            {appName}
          </Link>
        ) : (
          t("allApps")
        )}
        {" · "}
        {role}
      </>
    )
  }

  return (
    <li
      role="group"
      aria-label={address.address}
      className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Network className="size-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-sm font-medium">
              {address.address}
            </span>
            <CopyAddress address={address.address} />
            <Badge
              variant="outline"
              className={cn("text-xs", status.className)}
            >
              {status.label}
            </Badge>
            {address.is_primary && (
              <Badge variant="outline" className="gap-1 text-xs">
                <Star className="size-3" />
                {t("primary")}
              </Badge>
            )}
          </div>
          <div id={detailId} className="text-xs text-muted-foreground">
            {detail}
          </div>
          {linuxVps && (
            <div className="text-xs text-muted-foreground">
              {t("linuxRestartNote")}
            </div>
          )}
          {primaryLocked && (
            <div id={lockedId} className="text-xs text-muted-foreground">
              {t("primaryLastHint")}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
        {assigned ? (
          <>
            {!address.is_primary && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => onAction("primary", address)}
              >
                <Star className="mr-1.5 size-3.5" />
                {t("makePrimary")}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={busy || primaryLocked}
              aria-describedby={primaryLocked ? lockedId : undefined}
              onClick={() => onAction("unassign", address)}
            >
              <Unlink className="mr-1.5 size-3.5" />
              {t("unassign")}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            disabled={busy || address.removal_pending}
            aria-describedby={detailId}
            onClick={() => onAction("assign", address)}
          >
            <ArrowRightLeft className="mr-1.5 size-3.5" />
            {t("assign")}
          </Button>
        )}
      </div>
    </li>
  )
}

/* -------------------------------------------------------------------------- */
/*  Panel                                                                      */
/* -------------------------------------------------------------------------- */

export function DedicatedIpv4Panel({
  cyloId
}: {
  /** Show only this Appbox's addresses, plus unassigned ones to add to it. */
  cyloId?: number
}) {
  const t = useTranslations("appboxmanager.dedicatedIpv4")
  const selectId = useId()
  const useForId = useId()
  const appSelectId = useId()
  const { data: addresses, isLoading, error } = useMyDedicatedIpv4()
  const { data: cylos } = useCylosSummary()
  const { data: apps } = useInstalledApps(cyloId)

  const assignMutation = useAssignDedicatedIpv4()
  const primaryMutation = useMakeDedicatedIpv4Primary()
  const unassignMutation = useUnassignDedicatedIpv4()
  const busy =
    assignMutation.isPending ||
    primaryMutation.isPending ||
    unassignMutation.isPending

  // The action outlives `open`, so the dialog keeps its text while it closes.
  const [action, setAction] = useState<PendingAction | null>(null)
  const [open, setOpen] = useState(false)
  const [targetCyloId, setTargetCyloId] = useState("")
  const [scope, setScope] = useState<"all" | "one">("all")
  const [targetAppId, setTargetAppId] = useState("")
  const [makePrimary, setMakePrimary] = useState(false)

  const cylosById = useMemo(
    () => new Map((cylos ?? []).map((c) => [c.id, c])),
    [cylos]
  )
  const appboxName = (id: number) => cylosById.get(id)?.name ?? `#${id}`

  const appsById = useMemo(
    () => new Map((apps ?? []).map((app) => [app.id, app])),
    [apps]
  )
  const appName = (id: number) =>
    appsById.get(id)?.display_name || t("unknownApp", { id })
  const isLinuxVps = (instanceId: number | null) => {
    const app = instanceId !== null ? appsById.get(instanceId) : undefined
    return !!app && appKind(app) === "linux-vps"
  }

  const all = useMemo(() => addresses ?? [], [addresses])
  // On an Appbox's page, only its own addresses and the free ones.
  const shown = useMemo(
    () =>
      sortAddresses(
        cyloId
          ? all.filter((a) => a.cylo_id === cyloId || a.cylo_id === null)
          : all
      ),
    [all, cyloId]
  )

  /* ---- The assign dialog's choice ---- */

  const chosenCyloId = targetCyloId ? Number(targetCyloId) : null
  const appsHere = (apps ?? []).filter(
    (app) => app.cylo_id === chosenCyloId && canHoldAddress(app)
  )
  const chosenApp =
    scope === "one"
      ? appsHere.find((app) => String(app.id) === targetAppId)
      : undefined
  // null until the choice is complete, and on an Appbox that can't take one.
  const target: AddressTarget | null =
    chosenCyloId === null ||
    UNAVAILABLE_STATUSES.has(cylosById.get(chosenCyloId)?.status ?? "") ||
    (scope === "one" && !chosenApp)
      ? null
      : { cylo_id: chosenCyloId, instance_id: chosenApp?.id ?? null }
  const targetPrimary = target ? primaryOf(all, target) : undefined

  /* ---- The open dialog ---- */

  // What the address serves, or would serve: all of an Appbox's apps, or one.
  const subject = action?.kind === "assign" ? target : action?.address
  const subjectName = !subject
    ? ""
    : subject.instance_id !== null
      ? appName(subject.instance_id)
      : subject.cylo_id !== null
        ? appboxName(subject.cylo_id)
        : ""
  // A Linux VPS takes a new address, or drops one, when it restarts.
  const needsRestart =
    action?.kind !== "primary" && isLinuxVps(subject?.instance_id ?? null)
  // Another address takes over as primary, or the primary leaves. Only a
  // target's last address can leave as its primary.
  const replacesPrimary =
    action?.kind === "primary" ||
    (action?.kind === "assign" && !!targetPrimary && makePrimary)
  const removesPrimary =
    action?.kind === "unassign" && action.address.is_primary
  const firstAddress =
    action?.kind === "assign" && target !== null && !targetPrimary
  // The address the apps connect out from changes, and the server cuts the
  // connections they have open.
  const disconnects = replacesPrimary || removesPrimary || firstAddress
  // An Appbox's web addresses follow its all-apps primary, and are down until
  // DNS catches up. Not said for a first address: the server's shared address
  // keeps serving them meanwhile.
  const webMove =
    subject?.instance_id !== null
      ? null
      : replacesPrimary
        ? "primaryWebMove"
        : removesPrimary
          ? "unassignWebMove"
          : null

  const openAction = (
    kind: PendingAction["kind"],
    address: DedicatedIpv4Address
  ) => {
    setAction({
      kind,
      address,
      currentPrimary:
        address.cylo_id !== null
          ? primaryOf(all, {
              cylo_id: address.cylo_id,
              instance_id: address.instance_id
            })?.address
          : undefined
    })
    setMakePrimary(false)
    setTargetCyloId(cyloId ? String(cyloId) : "")
    setScope("all")
    setTargetAppId("")
    setOpen(true)
  }

  const closeDialog = () => {
    if (!busy) setOpen(false)
  }

  const onDone = (message: string) => (result: DedicatedIpv4Change) => {
    const description = needsRestart
      ? t("linuxRestartNote")
      : result?.applied === false
        ? t("appliedLater")
        : undefined
    toast.success(message, description ? { description } : {})
    setOpen(false)
  }

  const onError = (err: unknown) => {
    toast.error(refusalMessage(err) ?? t("actionFailed"))
  }

  const confirm = () => {
    if (!action) return
    const { id, address } = action.address
    if (action.kind === "assign") {
      if (target === null) return
      assignMutation.mutate(
        {
          id,
          cyloId: target.cylo_id,
          instanceId: target.instance_id ?? undefined,
          primary: makePrimary
        },
        {
          onSuccess: onDone(t("assigned", { address, target: subjectName })),
          onError
        }
      )
    } else if (action.kind === "primary") {
      primaryMutation.mutate(id, {
        onSuccess: onDone(t("primaryChanged", { address })),
        onError
      })
    } else {
      unassignMutation.mutate(id, {
        onSuccess: onDone(t("unassigned", { address })),
        onError
      })
    }
  }

  /* ---- Closed, failed or loading ---- */

  if (!addresses && isClosed(error)) {
    return (
      <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
        {t("notAvailable")}
      </div>
    )
  }

  const dialogText =
    action &&
    {
      assign: {
        title: t("assignTitle", { address: action.address.address }),
        description: t("assignDescription"),
        confirm: t("assign")
      },
      primary: {
        title: t("primaryTitle"),
        description: t("primaryDescription", {
          target: subjectName,
          address: action.address.address,
          current: action.currentPrimary ?? ""
        }),
        confirm: t("makePrimary")
      },
      unassign: {
        title: t("unassignTitle", { address: action.address.address }),
        description: t("unassignDescription", {
          target: subjectName,
          address: action.address.address
        }),
        confirm: t("unassign")
      }
    }[action.kind]

  return (
    <div className="space-y-4">
      <HowItWorks />

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-lg border bg-muted"
            />
          ))}
        </div>
      )}

      {!addresses && error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" />
          {t("loadFailed")}
        </div>
      )}

      {addresses && shown.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-10 text-center">
          <Network className="size-10 text-muted-foreground/40" />
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {cyloId && all.length > 0 ? t("emptyHere") : t("empty")}
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              {t("emptyDescription")}
            </p>
          </div>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="space-y-2">
          {shown.map((address) => (
            <AddressRow
              key={address.id}
              address={address}
              appboxName={
                address.cylo_id !== null ? appboxName(address.cylo_id) : ""
              }
              appName={
                address.instance_id !== null
                  ? appName(address.instance_id)
                  : undefined
              }
              linuxVps={isLinuxVps(address.instance_id)}
              primaryLocked={isPrimaryLocked(address, all)}
              showAppbox={!cyloId}
              busy={busy}
              onAction={openAction}
            />
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
        {action && dialogText && (
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{dialogText.title}</DialogTitle>
              <DialogDescription>{dialogText.description}</DialogDescription>
            </DialogHeader>

            {action.kind === "assign" && (
              <>
                <div className="space-y-1.5">
                  {!cyloId && (
                    <>
                      <Label htmlFor={selectId}>{t("appbox")}</Label>
                      {/* Enter picks from a list here; without the attribute it
                          would also press the dialog's button. */}
                      <Select
                        value={targetCyloId}
                        onValueChange={(value) => {
                          setTargetCyloId(value)
                          setTargetAppId("")
                          setMakePrimary(false)
                        }}
                      >
                        <SelectTrigger id={selectId}>
                          <SelectValue placeholder={t("chooseAppbox")} />
                        </SelectTrigger>
                        <SelectContent data-disable-enter-submit="true">
                          {(cylos ?? []).map((c) => (
                            <SelectItem
                              key={c.id}
                              value={String(c.id)}
                              disabled={UNAVAILABLE_STATUSES.has(c.status)}
                            >
                              <span data-anonymize-single>{c.name}</span>
                              {UNAVAILABLE_STATUSES.has(c.status) && (
                                <span className="ml-1 text-muted-foreground">
                                  ({t("appboxUnavailable")})
                                </span>
                              )}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t("amsterdamOnly")}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p id={useForId} className="text-sm font-medium">
                    {t("useFor")}
                  </p>
                  <div
                    role="group"
                    aria-labelledby={useForId}
                    className="flex gap-2"
                  >
                    {(["all", "one"] as const).map((value) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={scope === value ? "default" : "outline"}
                        aria-pressed={scope === value}
                        onClick={() => {
                          setScope(value)
                          setMakePrimary(false)
                        }}
                      >
                        {value === "all" ? t("allApps") : t("oneApp")}
                      </Button>
                    ))}
                  </div>
                  {scope === "all" ? (
                    <p className="text-xs text-muted-foreground">
                      {t("useAllHint")}
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        {t("useOneHint")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("useOneDomain")}
                      </p>
                    </>
                  )}
                </div>

                {scope === "one" &&
                  chosenCyloId !== null &&
                  (apps && appsHere.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("noApps")}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor={appSelectId}>{t("app")}</Label>
                      <Select
                        value={targetAppId}
                        onValueChange={(value) => {
                          setTargetAppId(value)
                          setMakePrimary(false)
                        }}
                        disabled={!apps}
                      >
                        <SelectTrigger id={appSelectId}>
                          <SelectValue placeholder={t("chooseApp")} />
                        </SelectTrigger>
                        <SelectContent data-disable-enter-submit="true">
                          {appsHere.map((app) => (
                            <SelectItem key={app.id} value={String(app.id)}>
                              {app.display_name}{" "}
                              <span className="text-muted-foreground">
                                {t(KIND_KEYS[appKind(app)])}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}

                {target !== null && !needsRestart && (
                  <p className="text-sm text-muted-foreground">
                    {!chosenApp
                      ? t("timingAll")
                      : appKind(chosenApp) === "windows-vps"
                        ? t("windowsTimingNote")
                        : t("timingDocker", { app: subjectName })}
                  </p>
                )}

                {target !== null &&
                  (targetPrimary ? (
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-primary"
                        checked={makePrimary}
                        onChange={(e) => setMakePrimary(e.target.checked)}
                      />
                      <span>
                        {t("assignMakePrimary")}
                        <span className="block text-xs text-muted-foreground">
                          {t("assignMakePrimaryHint", {
                            target: subjectName,
                            current: targetPrimary.address
                          })}
                        </span>
                      </span>
                    </label>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t("assignFirstIsPrimary", { target: subjectName })}
                    </p>
                  ))}
              </>
            )}

            {/* Only a primary with no others beside it can be unassigned, so
                a primary here is the last address of its app or Appbox. */}
            {action.kind === "unassign" && action.address.is_primary && (
              <p className="text-sm text-muted-foreground">
                {action.address.instance_id !== null
                  ? t("unassignLastApp", { app: subjectName })
                  : t("unassignPrimaryNote")}
              </p>
            )}

            {disconnects && (
              <p className="text-sm text-muted-foreground">
                {t("disconnectWarning", { target: subjectName })}
              </p>
            )}

            {webMove && (
              <p className="text-sm text-muted-foreground">{t(webMove)}</p>
            )}

            {needsRestart && (
              <p className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {t("linuxRestartNote")}
              </p>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={closeDialog} disabled={busy}>
                {t("cancel")}
              </Button>
              <Button
                variant={action.kind === "unassign" ? "destructive" : "default"}
                onClick={confirm}
                disabled={busy || (action.kind === "assign" && target === null)}
              >
                {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                {dialogText.confirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
