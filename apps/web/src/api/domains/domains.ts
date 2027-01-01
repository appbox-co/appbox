import type { DomainHostBody, DomainOption } from "@/api/apps/app-store"
import { apiDelete, apiGet, apiPost, apiPut } from "@/api/client"

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface Domain {
  id: number
  domain: string
  fqdn: string | null
  type: string | null // "domain" (base) | "subdomain"
  parent: number | null // parent domain id for subdomains
  parent_domain: string | null
  instance_id: number | null
  cylo_id: number | null // resolved from appinstance join
  app: string | null // installed app display name
  ip_address: string | null
  /** Set on a redirect row: the hostname it sends visitors to. */
  redirect_to?: string | null
  created_at: string
}

export interface InstanceDomain {
  id: number
  domain: string
  fqdn: string | null
  parent: number | null
  domain_id: number | null
  is_initial?: number | boolean
  created_at: string
}

export type AddInstanceDomainPayload = DomainHostBody & {
  domain_id: number
  cylo_id: number
  /** False leaves restarting a VPS to the customer. It restarts by default. */
  restart_vm?: boolean
}

/**
 * A hostname on the customer's own domain, or under their Appbox's address,
 * that the app's server answers with a 301 to redirect_to. It is attached to the app only for placement, and is
 * removed with deleteInstanceDomain(instanceId, id).
 */
export interface InstanceRedirect {
  id: number
  domain: string
  redirect_to: string
  created_at: string
}

/**
 * The source hostname (a subdomain of the base domain domain_id, or the base
 * domain itself) and the domains row it redirects to.
 */
export type InstanceRedirectPayload = DomainHostBody & {
  domain_id: number
  redirect_to_domain_id: number
}

/** Checks the source only; the target is checked when the redirect is added. */
export type CheckInstanceRedirectPayload = DomainHostBody & {
  domain_id: number
}

export interface InstanceRedirectCheck {
  /** The source hostname. */
  domain: string
  /** False when an app or another redirect already uses the hostname. */
  available: boolean
  verified: boolean
  expected_ip?: string
  resolved_ip?: string
  problem?: string | null
}

export interface ConfigSnippetItem {
  file?: string
  config?: string
  enable_command?: string
  reload_command?: string
  notes?: string
}

export interface InstanceDomainConfigResponse {
  domain: string
  is_custom_domain?: boolean
  config_snippets?: {
    nginx?: ConfigSnippetItem
    apache?: ConfigSnippetItem
  }
}

/* -------------------------------------------------------------------------- */
/*  API functions                                                              */
/* -------------------------------------------------------------------------- */

export async function getDomains(userId?: number): Promise<Domain[]> {
  const params = new URLSearchParams({ limit: "999" })
  if (userId) params.set("user_id", String(userId))
  const res = await apiGet<{ items: Domain[] } | Domain[]>(
    `domains?${params.toString()}`
  )
  return Array.isArray(res) ? res : (res.items ?? [])
}

/**
 * Another user's base domains, as the install dialogs list the signed-in
 * user's (domains/app/install). For an admin working on that user's app;
 * cylo-api lists another user's domains for admins only.
 */
export async function getBaseDomainsOf(
  userId: number
): Promise<DomainOption[]> {
  const domains = await getDomains(userId)
  return domains
    .filter((d) => d.type === "domain" && !d.instance_id)
    .map((d) => ({
      id: d.id,
      domain: d.domain,
      type: "domain",
      parent: d.parent,
      parent_domain: d.parent_domain
    }))
}

export async function deleteDomain(id: number): Promise<void> {
  return apiDelete(`domains/${id}`)
}

export async function getInstanceDomains(
  instanceId: number
): Promise<InstanceDomain[]> {
  const res = await apiGet<{ items: InstanceDomain[] } | InstanceDomain[]>(
    `domains/instance/${instanceId}`
  )
  return Array.isArray(res) ? res : (res.items ?? [])
}

export async function addInstanceDomain(
  instanceId: number,
  payload: AddInstanceDomainPayload
): Promise<InstanceDomain & InstanceDomainConfigResponse> {
  return apiPut<InstanceDomain & InstanceDomainConfigResponse>(
    `domains/instance/${instanceId}`,
    payload
  )
}

export async function getInstanceDomainConfig(
  instanceId: number,
  domain: string
): Promise<InstanceDomainConfigResponse> {
  return apiGet<InstanceDomainConfigResponse>(
    `domains/instance/${instanceId}/${encodeURIComponent(domain)}/config`
  )
}

/** `restartVm` false leaves restarting a VPS to the customer. */
export async function deleteInstanceDomain(
  instanceId: number,
  domainId: number,
  restartVm = true
): Promise<void> {
  return apiDelete(
    `domains/instance/${instanceId}/${domainId}`,
    restartVm ? {} : { params: { restart_vm: "0" } }
  )
}

export async function listInstanceRedirects(
  instanceId: number
): Promise<InstanceRedirect[]> {
  const res = await apiGet<{ items: InstanceRedirect[] } | InstanceRedirect[]>(
    `domains/instance/${instanceId}/redirects`
  )
  return Array.isArray(res) ? res : (res.items ?? [])
}

export async function checkInstanceRedirect(
  instanceId: number,
  body: CheckInstanceRedirectPayload
): Promise<InstanceRedirectCheck> {
  return apiPost<InstanceRedirectCheck>(
    `domains/instance/${instanceId}/redirects/check`,
    body
  )
}

export async function addInstanceRedirect(
  instanceId: number,
  body: InstanceRedirectPayload
): Promise<InstanceRedirect> {
  return apiPost<InstanceRedirect>(
    `domains/instance/${instanceId}/redirects`,
    body
  )
}
