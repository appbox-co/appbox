import { apiDelete, apiGet, apiPost } from "@/api/client"

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

/** One of the signed-in customer's dedicated IPv4 addresses. */
export interface DedicatedIpv4Address {
  id: number
  address: string
  /** The Appbox it is assigned to, or null when unassigned. */
  cylo_id: number | null
  /**
   * The one app it belongs to (manual mode), or null when it serves all the
   * Appbox's apps (managed mode) or is unassigned.
   */
  instance_id: number | null
  /**
   * New outbound connections leave from the primary address: the Appbox's
   * for its apps, or the app's own for an app with addresses of its own.
   */
  is_primary: boolean
  whmcs_addon_id: number | null
  /**
   * Unassigned, but its old server has not confirmed the removal yet. It can
   * be assigned again once that happens, within minutes.
   */
  removal_pending: boolean
  /**
   * Billing has suspended its addon. It stays the customer's, unassigned,
   * and can't be assigned until billing unsuspends it. Left out by an API
   * from before suspension.
   */
  suspended?: boolean
  assigned_at: string | null
  /**
   * Custom ports on an address shared by an Appbox. Left out by an API from
   * before custom ports.
   */
  forwards?: DedicatedIpv4Forward[]
}

/** A port or range of a managed address, forwarded to one app on its Appbox. */
export interface DedicatedIpv4Forward {
  id: number
  protocol: "tcp" | "udp"
  port_from: number
  /** The same as `port_from` for a single port. */
  port_to: number
  instance_id: number
  /** The app's port for a single port. A range keeps its port numbers. */
  target_port: number
}

/** A new forward. Leave `port_to` out for one port, `target_port` for the same port. */
export interface DedicatedIpv4ForwardRequest {
  protocol: "tcp" | "udp"
  port_from: number
  port_to?: number
  instance_id: number
  target_port?: number
}

/**
 * A change answers with the address as it is now. `applied` is false when
 * the server could not be told at once; it picks the change up within five
 * minutes.
 */
export interface DedicatedIpv4Change extends DedicatedIpv4Address {
  applied?: boolean
}

/* -------------------------------------------------------------------------- */
/*  API functions                                                              */
/* -------------------------------------------------------------------------- */

export async function getMyDedicatedIpv4(): Promise<DedicatedIpv4Address[]> {
  const res = await apiGet<{ addresses?: DedicatedIpv4Address[] }>(
    "dedicated-ipv4/mine"
  )
  return res?.addresses ?? []
}

/**
 * Assigns an address to an Appbox for all its apps, or, with `instanceId`, to
 * that one app on it.
 */
export async function assignDedicatedIpv4(
  id: number,
  cyloId: number,
  primary = false,
  instanceId?: number
): Promise<DedicatedIpv4Change> {
  return apiPost<DedicatedIpv4Change>(`dedicated-ipv4/mine/${id}/assign`, {
    cylo_id: cyloId,
    ...(instanceId !== undefined && { instance_id: instanceId }),
    primary
  })
}

export async function makeDedicatedIpv4Primary(
  id: number
): Promise<DedicatedIpv4Change> {
  return apiPost<DedicatedIpv4Change>(`dedicated-ipv4/mine/${id}/primary`)
}

export async function unassignDedicatedIpv4(
  id: number
): Promise<DedicatedIpv4Change> {
  return apiPost<DedicatedIpv4Change>(`dedicated-ipv4/mine/${id}/unassign`)
}

/** Forwards a port or range of a managed address to one app on its Appbox. */
export async function addDedicatedIpv4Forward(
  id: number,
  forward: DedicatedIpv4ForwardRequest
): Promise<DedicatedIpv4Forward & { applied?: boolean }> {
  return apiPost(`dedicated-ipv4/mine/${id}/forwards`, forward)
}

export async function removeDedicatedIpv4Forward(
  id: number,
  forwardId: number
): Promise<DedicatedIpv4Forward & { applied?: boolean }> {
  return apiDelete(`dedicated-ipv4/mine/${id}/forwards/${forwardId}`)
}
