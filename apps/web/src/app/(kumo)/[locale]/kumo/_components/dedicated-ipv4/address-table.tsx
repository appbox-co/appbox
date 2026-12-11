"use client"

import { useState } from "react"
import { Badge, Button, Table, Tooltip } from "@cloudflare/kumo"
import { CheckIcon, CopyIcon, HardDrivesIcon } from "@phosphor-icons/react"
import { toast } from "sonner"
import type { DedicatedIpv4Address } from "@/api/dedicated-ipv4/dedicated-ipv4"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { Link } from "@/i18n/routing"
import { crumbHref } from "../breadcrumb-flow"
import { kumoRoutes } from "../kumo-routes"
import { AppIcon } from "../ui/app-icon"
import { COPY } from "./copy"
import { appKind, canForward, isPrimaryLocked } from "./logic"

export type AddressAction = "assign" | "ports" | "primary" | "unassign"

/**
 * Where the table is shown, which decides its columns: every address the
 * customer owns, one Appbox's (with the free ones), or one app's.
 */
export type AddressTableContext = "account" | "appbox" | "app"

interface AddressTableProps {
  context: AddressTableContext
  /** The rows, in order. */
  addresses: readonly DedicatedIpv4Address[]
  /** Every address the customer owns, to tell which primaries are locked. */
  all: readonly DedicatedIpv4Address[]
  apps: ReadonlyMap<number, InstalledApp>
  appboxNames: ReadonlyMap<number, string>
  busy: boolean
  onAction: (action: AddressAction, address: DedicatedIpv4Address) => void
}

const LINK =
  "truncate font-medium text-kumo-default no-underline hover:underline"

function CopyButton({ address }: { address: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      size="sm"
      shape="square"
      variant="ghost"
      aria-label={COPY.copy(address)}
      icon={copied ? <CheckIcon className="text-kumo-success" /> : CopyIcon}
      onClick={() => {
        navigator.clipboard.writeText(address).then(
          () => {
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          },
          () => toast.error(COPY.actionFailed)
        )
      }}
    />
  )
}

/** A square the size of an app icon, for the rows that serve a whole Appbox. */
function AppboxMark() {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-kumo-base text-kumo-subtle ring ring-kumo-hairline">
      <HardDrivesIcon aria-hidden="true" size={16} />
    </span>
  )
}

function Status({ address }: { address: DedicatedIpv4Address }) {
  if (address.cylo_id === null) {
    return address.removal_pending ? (
      <Badge variant="warning" appearance="dot">
        {COPY.removing}
      </Badge>
    ) : address.suspended ? (
      <Badge variant="error" appearance="dot">
        {COPY.suspended}
      </Badge>
    ) : (
      <Badge variant="neutral" appearance="dot">
        {COPY.unassigned}
      </Badge>
    )
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge variant="success" appearance="dot">
        {COPY.active}
      </Badge>
      {address.is_primary && <Badge variant="secondary">{COPY.primary}</Badge>}
    </span>
  )
}

/** The customer's dedicated IPv4 addresses with what each serves and its actions. */
export function AddressTable({
  context,
  addresses,
  all,
  apps,
  appboxNames,
  busy,
  onAction
}: AddressTableProps) {
  const appboxName = (id: number) => appboxNames.get(id) ?? `#${id}`
  // The app pages it links to show where they were opened from
  const from =
    context === "account"
      ? "dedicated-ipv4"
      : context === "appbox"
        ? "appbox"
        : undefined

  /** What an assigned address serves, as the Assigned to / Used by cell. */
  const target = (address: DedicatedIpv4Address) => {
    if (address.cylo_id === null) {
      return (
        <span className="text-kumo-subtle">
          {address.removal_pending
            ? COPY.removingHint
            : address.suspended
              ? COPY.suspendedHint
              : COPY.notOnAppbox}
        </span>
      )
    }
    if (address.instance_id === null) {
      return (
        <span className="flex min-w-0 items-center gap-2.5">
          <AppboxMark />
          {context === "account" ? (
            <span className="grid min-w-0 gap-0.5">
              <Link
                href={crumbHref(kumoRoutes.appbox(address.cylo_id), from)}
                className={LINK}
              >
                {appboxName(address.cylo_id)}
              </Link>
              <span className="truncate text-kumo-subtle">{COPY.allApps}</span>
            </span>
          ) : (
            <span className="truncate font-medium">{COPY.allApps}</span>
          )}
        </span>
      )
    }
    const app = apps.get(address.instance_id)
    const name = app?.display_name || COPY.unknownApp(address.instance_id)
    return (
      <span className="flex min-w-0 items-center gap-2.5">
        <AppIcon icon={app?.icon_image ?? ""} name={name} className="size-7" />
        <span className="grid min-w-0 gap-0.5">
          <Link
            href={crumbHref(kumoRoutes.installedApp(address.instance_id), from)}
            className={LINK}
          >
            {name}
          </Link>
          <span className="truncate text-kumo-subtle">
            {context === "account"
              ? COPY.oneAppOn(appboxName(address.cylo_id))
              : app && COPY.kind[appKind(app)]}
          </span>
        </span>
      </span>
    )
  }

  const actions = (address: DedicatedIpv4Address) => {
    if (address.cylo_id === null) {
      if (address.suspended) return null
      return (
        <Button
          size="sm"
          variant="primary"
          disabled={busy || address.removal_pending}
          onClick={() => onAction("assign", address)}
        >
          {context === "appbox" ? COPY.assignHere : COPY.assign}
        </Button>
      )
    }
    const locked = isPrimaryLocked(address, all)
    const unassign = (
      <Button
        size="sm"
        disabled={busy || locked}
        onClick={() => onAction("unassign", address)}
      >
        {COPY.unassign}
      </Button>
    )
    return (
      <>
        {canForward(address) && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onAction("ports", address)}
          >
            {COPY.customPorts(address.forwards?.length ?? 0)}
          </Button>
        )}
        {!address.is_primary && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onAction("primary", address)}
          >
            {COPY.makePrimary}
          </Button>
        )}
        {locked ? (
          // A disabled button takes no pointer or focus, so the reason is on
          // a focusable wrapper.
          <Tooltip
            content={COPY.primaryLocked}
            render={<span tabIndex={0} className="inline-flex rounded-md" />}
          >
            {unassign}
          </Tooltip>
        ) : (
          unassign
        )}
      </>
    )
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.Head>{COPY.address}</Table.Head>
            {context !== "app" && (
              <Table.Head>
                {context === "account" ? COPY.assignedTo : COPY.usedBy}
              </Table.Head>
            )}
            <Table.Head className={context === "app" ? "w-full" : undefined}>
              {COPY.traffic}
            </Table.Head>
            {context !== "app" && <Table.Head>{COPY.status}</Table.Head>}
            <Table.Head>
              <span className="sr-only">{COPY.actions}</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {addresses.map((address) => (
            <Table.Row key={address.id}>
              <Table.Cell>
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-[0.9em] whitespace-nowrap">
                    {address.address}
                  </span>
                  <CopyButton address={address.address} />
                  {context === "app" && address.is_primary && (
                    <Badge variant="secondary">{COPY.primary}</Badge>
                  )}
                </span>
              </Table.Cell>
              {context !== "app" && (
                <Table.Cell className="w-full max-w-0 min-w-56">
                  {target(address)}
                </Table.Cell>
              )}
              <Table.Cell
                className={
                  address.is_primary
                    ? "whitespace-nowrap"
                    : "whitespace-nowrap text-kumo-subtle"
                }
              >
                {address.cylo_id === null
                  ? "—"
                  : address.is_primary
                    ? COPY.inOut
                    : COPY.inOnly}
              </Table.Cell>
              {context !== "app" && (
                <Table.Cell>
                  <Status address={address} />
                </Table.Cell>
              )}
              <Table.Cell>
                <span className="flex justify-end gap-1.5">
                  {actions(address)}
                </span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </div>
  )
}
