"use client"

import { useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Banner,
  Button,
  DropdownMenu,
  Empty,
  LinkButton
} from "@cloudflare/kumo"
import {
  ArrowSquareOutIcon,
  CaretDownIcon,
  NetworkIcon,
  ShoppingCartIcon,
  WarningCircleIcon
} from "@phosphor-icons/react"
import { toast } from "sonner"
import { ApiError } from "@/api/client"
import type { CyloSummary } from "@/api/cylos/cylos"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import {
  useAddDedicatedIpv4Forward,
  useAssignDedicatedIpv4,
  useMakeDedicatedIpv4Primary,
  useMyDedicatedIpv4,
  useRemoveDedicatedIpv4Forward,
  useUnassignDedicatedIpv4,
  type DedicatedIpv4Address,
  type DedicatedIpv4Forward,
  type DedicatedIpv4ForwardRequest
} from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import {
  useInstalledApps,
  useRestartApp
} from "@/api/installed-apps/hooks/use-installed-apps"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { BILLING_BASE_URL, EMPTY_IN_CARD } from "../shared"
import { ActionDialog } from "../ui/actions-dialog"
import { Panel } from "../ui/panel"
import { LinesSkeleton } from "../ui/skeletons"
import { AddressTable, type AddressAction } from "./address-table"
import { AddressTraffic } from "./address-traffic"
import { AssignDialog, type AssignRequest } from "./assign-dialog"
import { CustomPortsDialog } from "./custom-ports-dialog"
import { appKind, forwardPorts, primaryOf, sortAddresses } from "./logic"
import { canRestart, noRestartKey, RestartOption } from "./restart-option"

/** Billing lists the addons a customer can order, per service, here. */
const ADDONS_URL = `${BILLING_BASE_URL}/cart.php?gid=addons`

/** Billing's dedicated IPv4 addon. */
const ADDON_ID = 2

/**
 * Puts the dedicated IPv4 addon for one Appbox's service in billing's cart.
 * Billing refuses it while the addon is hidden, which it is until day 4.
 */
function addonUrl(appbox: CyloSummary) {
  return `${BILLING_BASE_URL}/cart.php?a=add&aid=${ADDON_ID}&productid=${appbox.whmcs_serviceid}`
}

/** Which addresses a section shows: every one, one Appbox's, or one app's. */
export type DedicatedIpv4Scope =
  | { kind: "account" }
  | { kind: "appbox"; cyloId: number }
  | { kind: "app"; app: InstalledApp }

/** The API answers 403 while dedicated IPv4 is closed for this account. */
function isClosed(error: unknown) {
  return error instanceof ApiError && error.status === 403
}

/** The API's own message for a refusal (4xx), else the generic one. */
function failureMessage(error: unknown, generic: string) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500)
    return error.message || generic
  return generic
}

/**
 * Buys an address in billing, for one Appbox or, without `cyloId`, for one
 * the customer picks. From day 4 it goes straight to the addon for an
 * Appbox that can take an address, and hides when none can. Before then,
 * billing's addon page. Hidden while billing would refuse the order.
 */
export function BuyAddressLink({
  size = "base",
  cyloId
}: {
  size?: "sm" | "base"
  cyloId?: number
}) {
  const t = useTranslations("kumo.ipv4")
  const { error } = useMyDedicatedIpv4()
  const { data: cylos } = useCylosSummary()
  if (isClosed(error)) return null

  const variant = size === "sm" ? "secondary" : "primary"
  const link = (href: string) => (
    <LinkButton
      href={href}
      external
      size={size}
      variant={variant}
      icon={ShoppingCartIcon}
    >
      {t("buy")}
      <ArrowSquareOutIcon aria-hidden="true" size={12} />
    </LinkButton>
  )

  if (!isNextLaunchWeekEnabled("day_4")) return link(ADDONS_URL)

  const appboxes = (cylos ?? []).filter(
    (cylo) =>
      cylo.dedicated_ipv4_available &&
      Number(cylo.whmcs_serviceid) > 0 &&
      (cyloId === undefined || cylo.id === cyloId)
  )
  if (appboxes.length === 0) return null
  if (appboxes.length === 1) return link(addonUrl(appboxes[0]))

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        render={
          <Button size={size} variant={variant} icon={ShoppingCartIcon}>
            {t("buy")}
            <CaretDownIcon aria-hidden="true" size={12} />
          </Button>
        }
      />
      <DropdownMenu.Content>
        <DropdownMenu.Group>
          <DropdownMenu.Label>{t("buyFor")}</DropdownMenu.Label>
          {appboxes.map((appbox) => (
            <DropdownMenu.LinkItem
              key={appbox.id}
              href={addonUrl(appbox)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {appbox.name}
            </DropdownMenu.LinkItem>
          ))}
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}

/**
 * The customer's dedicated IPv4 addresses for one scope, with the dialogs that
 * assign, promote and unassign them.
 */
export function DedicatedIpv4Section({ scope }: { scope: DedicatedIpv4Scope }) {
  const t = useTranslations("kumo.ipv4")
  const tCommon = useTranslations("kumo.common")
  const { data: addresses, isLoading, error } = useMyDedicatedIpv4()
  const { data: cylos } = useCylosSummary()
  const { data: installed } = useInstalledApps()

  const assignMutation = useAssignDedicatedIpv4()
  const primaryMutation = useMakeDedicatedIpv4Primary()
  const unassignMutation = useUnassignDedicatedIpv4()
  const addPortMutation = useAddDedicatedIpv4Forward()
  const removePortMutation = useRemoveDedicatedIpv4Forward()
  const restartMutation = useRestartApp()
  const busy =
    assignMutation.isPending ||
    primaryMutation.isPending ||
    unassignMutation.isPending ||
    addPortMutation.isPending ||
    removePortMutation.isPending

  // A dialog's subject outlives `open`, so its text holds while it closes.
  const [action, setAction] = useState<{
    kind: "primary" | "unassign"
    address: DedicatedIpv4Address
  } | null>(null)
  const [actionOpen, setActionOpen] = useState(false)
  // Whether to restart a Linux VPS that an address is unassigned from.
  const [restart, setRestart] = useState(true)
  const [assignAddress, setAssignAddress] = useState<DedicatedIpv4Address>()
  const [assignOpen, setAssignOpen] = useState(false)
  // A new key mounts the assign dialog afresh, so each opening starts empty.
  const [assignKey, setAssignKey] = useState(0)
  // The custom ports dialog follows the address by id, so its list updates.
  const [portsId, setPortsId] = useState<number>()
  const [portsOpen, setPortsOpen] = useState(false)
  const [portsKey, setPortsKey] = useState(0)
  const [dialogError, setDialogError] = useState<string>()

  const all = useMemo(() => addresses ?? [], [addresses])
  const apps = useMemo(
    () => new Map((installed ?? []).map((app) => [app.id, app])),
    [installed]
  )
  const appboxNames = useMemo(
    () => new Map((cylos ?? []).map((cylo) => [cylo.id, cylo.name])),
    [cylos]
  )
  const servers = useMemo(
    () => new Map((cylos ?? []).map((cylo) => [cylo.id, cylo.server_name])),
    [cylos]
  )

  const shown = sortAddresses(
    scope.kind === "account"
      ? all
      : scope.kind === "appbox"
        ? all.filter((a) => a.cylo_id === scope.cyloId || a.cylo_id === null)
        : all.filter((a) => a.instance_id === scope.app.id)
  )

  const appName = (id: number) =>
    apps.get(id)?.display_name || t("unknownApp", { id })

  /** What an assigned address serves, by name: its app, or its Appbox. */
  const targetName = (address: {
    cylo_id: number | null
    instance_id: number | null
  }) => {
    if (address.instance_id !== null) return appName(address.instance_id)
    return address.cylo_id !== null
      ? (appboxNames.get(address.cylo_id) ?? `#${address.cylo_id}`)
      : ""
  }

  const openAssign = (address?: DedicatedIpv4Address) => {
    setAssignAddress(address)
    setAssignKey((key) => key + 1)
    setDialogError(undefined)
    setAssignOpen(true)
  }

  const onAction = (kind: AddressAction, address: DedicatedIpv4Address) => {
    if (kind === "assign") {
      openAssign(address)
      return
    }
    if (kind === "ports") {
      setPortsId(address.id)
      setPortsKey((key) => key + 1)
      setDialogError(undefined)
      setPortsOpen(true)
      return
    }
    setAction({ kind, address })
    setRestart(true)
    setDialogError(undefined)
    setActionOpen(true)
  }

  const done =
    (message: string, close: () => void, description?: string) =>
    (result: { applied?: boolean }) => {
      const later = result?.applied === false ? t("appliedLater") : undefined
      const detail = description ?? later
      toast.success(message, detail ? { description: detail } : {})
      close()
    }
  const failed = (err: unknown) =>
    setDialogError(failureMessage(err, t("actionFailed")))

  /**
   * The app an address belongs to, when it is a Linux VPS. An app's own page
   * already has it, even if the list of installed apps didn't load.
   */
  const linuxVps = (instanceId: number | null | undefined) => {
    if (!instanceId) return undefined
    const app =
      scope.kind === "app" && scope.app.id === instanceId
        ? scope.app
        : apps.get(instanceId)
    return app && appKind(app) === "linux-vps" ? app : undefined
  }

  const restartVps = (app: InstalledApp) =>
    restartMutation.mutate(app.id, {
      onSuccess: () =>
        toast.success(t("linuxRestarting", { app: app.display_name })),
      // useRestartApp has already shown why the restart was refused.
      onError: () => toast.info(t("linuxRestartNote"))
    })

  /** How a Linux VPS gets a change when it isn't restarted along with it. */
  const laterNote = (app: InstalledApp, applied: boolean | undefined) => {
    const name = { app: app.display_name }
    return t(applied === false ? "linuxRestartLater" : noRestartKey(app), name)
  }

  /**
   * `done`, and then the restart of the Linux VPS whose addresses changed, if
   * there is one and it was asked for. Not while its server doesn't know of
   * the change yet: the restart would miss it.
   */
  const doneWithRestart =
    (
      message: string,
      close: () => void,
      app: InstalledApp | undefined,
      restartNow: boolean
    ) =>
    (result: { applied?: boolean }) => {
      const applied = result?.applied
      const restarts =
        restartNow && applied !== false && !!app && canRestart(app)
      done(
        message,
        close,
        app && !restarts ? laterNote(app, applied) : undefined
      )(result)
      if (restarts) restartVps(app)
    }

  const assign = (request: AssignRequest, restartNow: boolean) => {
    const address = all.find((a) => a.id === request.id)?.address ?? ""
    const target = {
      cylo_id: request.cyloId,
      instance_id: request.instanceId ?? null
    }
    assignMutation.mutate(request, {
      onSuccess: doneWithRestart(
        t("assigned", { address, target: targetName(target) }),
        () => setAssignOpen(false),
        linuxVps(request.instanceId),
        restartNow
      ),
      onError: failed
    })
  }

  const confirmAction = () => {
    if (!action) return
    const { id, address } = action.address
    const close = () => setActionOpen(false)
    if (action.kind === "primary") {
      primaryMutation.mutate(id, {
        onSuccess: done(t("primaryChanged", { address }), close),
        onError: failed
      })
    } else {
      unassignMutation.mutate(id, {
        onSuccess: doneWithRestart(
          t("unassignedToast", { address }),
          close,
          linuxVps(action.address.instance_id),
          restart
        ),
        onError: failed
      })
    }
  }

  const portsAddress = all.find((a) => a.id === portsId)

  const addPort = (request: DedicatedIpv4ForwardRequest, reset: () => void) => {
    if (!portsAddress) return
    const ports = forwardPorts(request)
    addPortMutation.mutate(
      { id: portsAddress.id, forward: request },
      {
        onSuccess: done(
          t("portAdded", {
            ports,
            app: appName(request.instance_id)
          }),
          () => {
            setDialogError(undefined)
            reset()
          }
        ),
        onError: failed
      }
    )
  }

  const removePort = (forward: DedicatedIpv4Forward) => {
    if (!portsAddress) return
    removePortMutation.mutate(
      { id: portsAddress.id, forwardId: forward.id },
      {
        onSuccess: done(
          t("portRemoved", { ports: forwardPorts(forward) }),
          () => setDialogError(undefined)
        ),
        onError: failed
      }
    )
  }

  /* ---- Closed for this account ---- */

  if (!addresses && isClosed(error)) {
    // An app's page has room for it only once the feature is open.
    if (scope.kind === "app") return null
    return (
      <Panel title={t("title")}>
        <p className="text-kumo-subtle">{t("notAvailable")}</p>
      </Panel>
    )
  }

  /* ---- The dialogs' text ---- */

  let actionText = { title: "", description: "" as ReactNode, confirm: "" }
  if (action) {
    const subject = action.address
    const name = targetName(subject)
    if (action.kind === "primary") {
      const current =
        subject.cylo_id !== null
          ? primaryOf(all, {
              cylo_id: subject.cylo_id,
              instance_id: subject.instance_id
            })?.address
          : undefined
      actionText = {
        title: t("primaryTitle"),
        description: (
          <>
            <p>
              {t("primaryDescription", {
                target: name,
                address: subject.address,
                current: current ?? ""
              })}
            </p>
            <p>{t("disconnects", { target: name })}</p>
            {subject.instance_id === null && <p>{t("primaryWebMove")}</p>}
          </>
        ),
        confirm: t("makePrimary")
      }
    } else {
      // Only a primary with nothing else beside it can be unassigned, so a
      // primary here is its target's last address.
      const last = subject.is_primary
        ? subject.instance_id !== null
          ? t("unassignLastApp", { app: name })
          : t("unassignLastAppbox")
        : null
      actionText = {
        title: t("unassignTitle", { address: subject.address }),
        description: (
          <>
            <p>
              {t("unassignDescription", {
                target: name,
                address: subject.address
              })}
            </p>
            {last && (
              <>
                <p>{last}</p>
                <p>{t("disconnects", { target: name })}</p>
                {subject.instance_id === null && <p>{t("unassignWebMove")}</p>}
              </>
            )}
          </>
        ),
        confirm: t("unassign")
      }
    }
  }

  const unassignedVps =
    action?.kind === "unassign"
      ? linuxVps(action.address.instance_id)
      : undefined

  /* ---- The panel ---- */

  const title = scope.kind === "account" ? t("yourAddresses") : t("title")
  const panelAction =
    scope.kind === "appbox" ? (
      <BuyAddressLink size="sm" cyloId={scope.cyloId} />
    ) : scope.kind === "app" ? (
      <Button
        size="sm"
        disabled={busy || !addresses}
        onClick={() => openAssign()}
      >
        {t("assignAddress")}
      </Button>
    ) : undefined

  const empty =
    scope.kind === "app"
      ? { title: t("emptyApp"), description: t("emptyAppDescription") }
      : scope.kind === "appbox" && all.length > 0
        ? { title: t("emptyHere"), description: t("emptyDescription") }
        : { title: t("empty"), description: t("emptyDescription") }

  return (
    <>
      <Panel
        title={title}
        count={addresses ? shown.length : undefined}
        action={panelAction}
        flush
      >
        {scope.kind === "appbox" && (
          <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
            {t("appboxDescription")}
          </p>
        )}

        {isLoading ? (
          <LinesSkeleton />
        ) : !addresses ? (
          <div className="p-3">
            <Banner
              role="alert"
              variant="error"
              icon={<WarningCircleIcon weight="fill" />}
              text={t("loadFailed")}
            />
          </div>
        ) : shown.length === 0 ? (
          <Empty
            className={EMPTY_IN_CARD}
            size="sm"
            icon={<NetworkIcon size={32} />}
            title={empty.title}
            description={empty.description}
          />
        ) : (
          <AddressTable
            context={scope.kind}
            addresses={shown}
            all={all}
            apps={apps}
            appboxNames={appboxNames}
            busy={busy}
            onAction={onAction}
          />
        )}
      </Panel>

      {addresses && <AddressTraffic addresses={shown} servers={servers} />}

      <AssignDialog
        key={assignKey}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        address={assignAddress}
        all={all}
        appboxes={cylos ?? []}
        apps={installed ?? []}
        cyloId={scope.kind === "appbox" ? scope.cyloId : undefined}
        app={scope.kind === "app" ? scope.app : undefined}
        pending={assignMutation.isPending}
        error={assignOpen ? dialogError : undefined}
        onAssign={assign}
      />

      <CustomPortsDialog
        key={portsKey}
        open={portsOpen}
        onOpenChange={setPortsOpen}
        address={portsAddress}
        appboxName={portsAddress ? targetName(portsAddress) : ""}
        apps={installed ?? []}
        adding={addPortMutation.isPending}
        removing={removePortMutation.isPending}
        error={portsOpen ? dialogError : undefined}
        onAdd={addPort}
        onRemove={removePort}
      />

      <ActionDialog
        open={actionOpen}
        onOpenChange={(next) => !busy && setActionOpen(next)}
        title={actionText.title}
        description={actionText.description}
        error={actionOpen ? dialogError : undefined}
        cancelLabel={tCommon("cancel")}
        cancelDisabled={busy}
        cancelAutoFocus
        onCancel={() => setActionOpen(false)}
        confirmLabel={actionText.confirm}
        confirmLoading={busy}
        confirmDisabled={busy}
        destructive={action?.kind === "unassign"}
        onConfirm={confirmAction}
      >
        {unassignedVps && (
          <RestartOption
            app={unassignedVps}
            checked={restart}
            onCheckedChange={setRestart}
          />
        )}
      </ActionDialog>
    </>
  )
}
