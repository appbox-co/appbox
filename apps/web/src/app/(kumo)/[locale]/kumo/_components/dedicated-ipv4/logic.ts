import type { DedicatedIpv4Address } from "@/api/dedicated-ipv4/dedicated-ipv4"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"

/** How an app picks up an address of its own, which decides when it works. */
export type AppKind = "docker" | "linux-vps" | "windows-vps"

/**
 * A Docker app takes an address at once, a Windows VPS within five minutes
 * and a Linux VPS when it next starts. The API keeps a VM's image to itself,
 * so a Windows VPS is told apart by the opt-in only Windows VMs get, or else
 * by its catalogue name.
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
