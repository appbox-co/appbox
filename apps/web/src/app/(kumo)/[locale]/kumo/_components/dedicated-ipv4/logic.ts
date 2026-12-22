import type {
  DedicatedIpv4Address,
  DedicatedIpv4Forward,
  DedicatedIpv4ForwardRequest
} from "@/api/dedicated-ipv4/dedicated-ipv4"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"

/** How an app picks up an address of its own, which decides when it works. */
export type AppKind = "docker" | "linux-vps" | "windows-vps"

/** The message that names each kind of app, under `kumo.ipv4`. */
export const APP_KIND_KEYS = {
  docker: "kind.docker",
  "linux-vps": "kind.linuxVps",
  "windows-vps": "kind.windowsVps"
} as const satisfies Record<AppKind, string>

/**
 * A Docker app takes an address at once, a Windows VPS within five minutes
 * and a Linux VPS when it restarts after those five minutes. The API keeps a
 * VM's image to itself, so a Windows VPS is told apart by the opt-in only
 * Windows VMs get, or else by its catalogue name.
 */
export function appKind(
  app: Pick<
    InstalledApp,
    "app_type" | "display_name" | "windows_preshutdown_enabled"
  >
): AppKind {
  if (app.app_type !== "vm") return "docker"
  if (app.windows_preshutdown_enabled || /\bwindows\b/i.test(app.display_name))
    return "windows-vps"
  return "linux-vps"
}

/**
 * Whether the API lets an address belong to this app: one of the customer's
 * own, not one built into the Appbox and not being removed.
 */
export function canHoldAddress(
  app: Pick<InstalledApp, "cylo_default" | "status">
) {
  return app.cylo_default !== 1 && app.status !== "deleting"
}

/** What an address serves: all of an Appbox's apps, or one app on it. */
export interface AddressTarget {
  cylo_id: number
  /** null for all the Appbox's apps. */
  instance_id: number | null
}

/**
 * Addresses that serve the same target share one primary: the source of that
 * target's new outbound connections.
 */
function serves(address: DedicatedIpv4Address, target: AddressTarget) {
  return (
    address.cylo_id === target.cylo_id &&
    address.instance_id === target.instance_id
  )
}

/** The target's primary address, if it has any addresses. */
export function primaryOf(
  addresses: readonly DedicatedIpv4Address[],
  target: AddressTarget
) {
  return addresses.find((a) => a.is_primary && serves(a, target))
}

/**
 * The API refuses to unassign a primary while another address serves the
 * same target: another has to become primary first.
 */
export function isPrimaryLocked(
  address: DedicatedIpv4Address,
  addresses: readonly DedicatedIpv4Address[]
) {
  if (address.cylo_id === null || !address.is_primary) return false
  const target = { cylo_id: address.cylo_id, instance_id: address.instance_id }
  return addresses.some((a) => a.id !== address.id && serves(a, target))
}

/**
 * Assigned addresses first, by Appbox, each Appbox's all-apps addresses before
 * its apps' own, primaries first; then the ones on no Appbox.
 */
export function sortAddresses(addresses: readonly DedicatedIpv4Address[]) {
  const last = Number.MAX_SAFE_INTEGER
  return [...addresses].sort(
    (a, b) =>
      (a.cylo_id ?? last) - (b.cylo_id ?? last) ||
      (a.instance_id ?? 0) - (b.instance_id ?? 0) ||
      Number(b.is_primary) - Number(a.is_primary) ||
      a.id - b.id
  )
}

/** The most custom ports one address can have, as the API allows. */
export const MAX_FORWARDS = 50

/** Custom ports work on an address shared by an Appbox, not on an app's own. */
export function canForward(address: DedicatedIpv4Address) {
  return address.cylo_id !== null && address.instance_id === null
}

/**
 * The addresses that forward ports to an Appbox's apps: those it shares with
 * all its apps. When the Appbox moves server, its addresses stay on it but
 * forward nothing until the old server has let them go (`removal_pending`).
 */
function forwardingAddresses(
  addresses: readonly DedicatedIpv4Address[],
  cyloId: number
) {
  return addresses.filter(
    (a) => a.cylo_id === cyloId && canForward(a) && !a.removal_pending
  )
}

/**
 * Where else one of an app's host ports answers: on each address its Appbox
 * forwards on, as the server's own address does. An app's own address is
 * routed to it whole, so it has no host ports, and a custom port on an
 * address takes that port. `skip` names host ports the server doesn't
 * forward on them: a VM's console ports.
 */
export function dedicatedEndpoints(
  port: { host_port: number; protocol: string | null },
  addresses: readonly DedicatedIpv4Address[],
  cyloId: number,
  skip: readonly number[] = []
) {
  const { protocol, host_port: hostPort } = port
  if ((protocol !== "tcp" && protocol !== "udp") || skip.includes(hostPort))
    return []
  const takenByCustomPort = (address: DedicatedIpv4Address) =>
    (address.forwards ?? []).some(
      (f) =>
        f.protocol === protocol &&
        f.port_from <= hostPort &&
        hostPort <= f.port_to
    )
  return forwardingAddresses(addresses, cyloId)
    .filter((a) => !takenByCustomPort(a))
    .map((a) => `${a.address}:${hostPort}`)
}

/**
 * The custom ports that point at an app, as rows of its Ports tab: the port
 * or range on one of the addresses its Appbox forwards on, and the app's
 * port it reaches. A range keeps its port numbers.
 */
export function customPortsOf(
  app: { id: number; cylo_id: number },
  addresses: readonly DedicatedIpv4Address[]
) {
  return forwardingAddresses(addresses, app.cylo_id).flatMap((a) =>
    (a.forwards ?? [])
      .filter((f) => f.instance_id === app.id)
      .map((f) => ({
        id: f.id,
        internal_port:
          f.port_to === f.port_from ? `${f.target_port}` : portSpan(f),
        protocol: f.protocol,
        at: `${a.address}:${portSpan(f)}`
      }))
  )
}

/** The add-a-port form as typed: number fields are strings, empty if blank. */
export interface ForwardForm {
  protocol: "tcp" | "udp"
  portFrom: string
  portTo: string
  appId: number | null
  targetPort: string
}

/** Whether the form asks for a range: a last port other than the first. */
export function isRange(form: Pick<ForwardForm, "portFrom" | "portTo">) {
  return form.portTo !== "" && Number(form.portTo) !== Number(form.portFrom)
}

/**
 * The request the form makes, or null until it has a port and an app. A
 * range keeps its port numbers, so it sends no app port. The API checks the
 * numbers and says what is wrong with them.
 */
export function forwardRequest(
  form: ForwardForm
): DedicatedIpv4ForwardRequest | null {
  if (form.portFrom === "" || form.appId === null) return null
  const from = Number(form.portFrom)
  const range = isRange(form)
  const target =
    range || form.targetPort === "" ? from : Number(form.targetPort)
  return {
    protocol: form.protocol,
    port_from: from,
    ...(range && { port_to: Number(form.portTo) }),
    instance_id: form.appId,
    ...(target !== from && { target_port: target })
  }
}

/** A forward's port or range on the address: "8080" or "27015-27030". */
function portSpan(forward: { port_from: number; port_to?: number }) {
  const to = forward.port_to ?? forward.port_from
  return to === forward.port_from
    ? `${forward.port_from}`
    : `${forward.port_from}-${to}`
}

/** A forward's ports on the address: "TCP 8080" or "UDP 27015-27030". */
export function forwardPorts(
  forward: Pick<DedicatedIpv4Forward, "protocol" | "port_from"> & {
    port_to?: number
  }
) {
  return `${forward.protocol.toUpperCase()} ${portSpan(forward)}`
}
