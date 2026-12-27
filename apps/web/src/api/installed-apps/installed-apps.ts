import type { CustomField } from "@/api/apps/app-store"
import { apiDelete, apiGet, apiPost, apiPut, serverApiGet } from "@/api/client"
import { idempotencyHeaders } from "@/api/idempotency"
import { getVmControlPending, hasWindowsPreshutdown } from "./vm-control"

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface InstalledApp {
  id: number
  app_id: number
  display_name: string
  icon_image: string
  version: string
  status: string
  /** Only start, stop and restart work now (withMigrationStatus). */
  power_only?: boolean
  /** Why the install failed; set only when status is "failed". */
  install_failed_reason?: string
  port: number
  cylo_id: number
  /** The account that owns the app. */
  user_id: number
  cylo_name: string
  server_name: string
  domain: string
  app_slots: number
  install_date: string
  /** "docker" for container apps, "vm" for virtual machine apps */
  app_type: string
  /** Server-owned pending operation, including protected Windows restart. */
  vm_control_pending?: boolean
  /** Explicit API capability: Windows image and server-owned opt-in both verified. */
  windows_preshutdown_enabled?: boolean
  state: number
  enabled: boolean
  cylo_default: number
  multiple_domains: number
  boost_slots: number
  use_boost_system: number
  boost_increment: number
  max_boost_multiplier: number
  max_boost_slots: number
  ram: number
  cpus: number
  can_update: boolean
  allow_downgrade: boolean
  update_text?: string
  /** App's backend default version string (update target). */
  default_version: string
  custom_description?: string
  custom_field_postinstall_description?: string | null
  documentation_url?: string
  custom_fields?: Record<string, CustomField>
  available_versions: { id: number; version: string; created_at?: string }[]
}

export interface InstalledAppVncInfo {
  vnc_port: number | null
  websocket_port: number | null
  password: string
  instance_id: number
  vm_name: string | null
}

/**
 * How long after it was created a first install may still be in the hands of
 * the API request that started it. Mirrors
 * AppService::INSTALL_DISPATCH_WINDOW_SECONDS in cylo-api: past this the API
 * treats the install as abandoned and accepts an uninstall for it.
 */
export const INSTALL_DISPATCH_WINDOW_MS = 2700 * 1000

/**
 * When an installing app may be uninstalled, in epoch milliseconds, or null
 * when it is not installing or its start time is unknown.
 */
export function installRemovableAt(
  app: Pick<InstalledApp, "status" | "install_date">
): number | null {
  if (app.status !== "installing") return null
  const startedAt = Date.parse(app.install_date)
  return Number.isNaN(startedAt) ? null : startedAt + INSTALL_DISPATCH_WINDOW_MS
}

/* -------------------------------------------------------------------------- */
/*  API functions                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Map a raw backend app-instance record to our InstalledApp type.
 * Backend field names differ: state (int) → status (string),
 * cyloname → cylo_name, version (int) → looked up from app object, etc.
 */

function mapInstalledApp(raw: Record<string, unknown>): InstalledApp {
  const flag = (value: unknown): boolean => {
    if (typeof value === "boolean") return value
    if (typeof value === "number") return value === 1
    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase()
      if (normalized === "1" || normalized === "true") return true
      if (normalized === "0" || normalized === "false" || normalized === "")
        return false
    }
    return false
  }

  const isDeleting = flag(raw.deleting)
  const isUpdating = flag(raw.updating)
  const isInstalling = flag(raw.installing)
  const isFrozen = flag(raw.frozen)
  const isEnabled = flag(raw.enabled)
  const state = Number(raw.state ?? 0)

  let status = "offline"
  // An install the server gave up on: it never ran and can only be removed.
  const isInstallFailed = flag(raw.install_failed)

  if (isDeleting) status = "deleting"
  else if (isInstallFailed) status = "failed"
  else if (isUpdating) status = "updating"
  else if (isInstalling) status = "installing"
  else if (isFrozen) status = "frozen"
  else if (!isEnabled) status = "inactive"
  else if (state === 1) status = "online"

  const app = raw.app as Record<string, unknown> | undefined
  const customPostinstallDescriptionRaw =
    app?.custom_field_postinstall_description ??
    app?.customFieldPostinstallDescription ??
    raw.custom_field_postinstall_description ??
    raw.customFieldPostinstallDescription
  const customDescriptionRaw =
    customPostinstallDescriptionRaw ??
    app?.custom_description ??
    app?.customDescription ??
    raw.custom_description ??
    raw.customDescription
  const availableVersionsRaw =
    raw.available_versions ?? app?.available_versions ?? app?.versions ?? []
  const updateTextRaw =
    app?.updateText ?? app?.update_text ?? raw.updateText ?? raw.update_text
  const availableVersions = Array.isArray(availableVersionsRaw)
    ? availableVersionsRaw
        .map((v: Record<string, unknown>) => ({
          id: Number(v?.id ?? 0),
          version: String(v?.version ?? ""),
          created_at:
            typeof v?.created_at === "string" ? v.created_at : undefined
        }))
        .filter((v) => v.id > 0 && v.version.length > 0)
    : []

  return {
    id: Number(raw.id),
    app_id: Number(raw.app_id ?? 0),
    display_name: String(raw.display_name ?? ""),
    icon_image: String(raw.icon_image ?? ""),
    version: String(raw.version ?? app?.version ?? raw.latest_ver ?? ""),
    status,
    install_failed_reason:
      isInstallFailed && typeof raw.install_failed_reason === "string"
        ? raw.install_failed_reason
        : undefined,
    port: Number(raw.port ?? 0),
    cylo_id: Number(raw.cylo_id ?? 0),
    user_id: Number(raw.user_id ?? 0),
    cylo_name: String(raw.cyloname ?? ""),
    server_name: String(raw.server_name ?? ""),
    domain: String(raw.domain ?? ""),
    app_slots: Number(raw.app_slots ?? 1),
    install_date: raw.created_at ? String(raw.created_at) : "",
    app_type: String(app?.type ?? "docker"),
    vm_control_pending: getVmControlPending(String(app?.type ?? "docker"), raw),
    windows_preshutdown_enabled: hasWindowsPreshutdown(
      String(app?.type ?? "docker"),
      raw
    ),
    state,
    enabled: isEnabled,
    cylo_default: Number(raw.cylo_default ?? 0),
    multiple_domains: Number(
      app?.multiple_domains ?? raw.multiple_domains ?? 0
    ),
    boost_slots: Number(raw.boost_slots ?? 0),
    use_boost_system: Number(raw.use_boost_system ?? 0),
    boost_increment: Number(raw.boost_increment ?? 0.1),
    max_boost_multiplier: Number(raw.max_boost_multiplier ?? 8),
    max_boost_slots: Number(raw.max_boost_slots ?? 0),
    ram: Number(raw.ram ?? raw.Memory ?? 0),
    cpus: Number(raw.cpus ?? raw.CPUs ?? 0),
    can_update: Number(app?.canUpdate ?? raw.canUpdate ?? 1) === 1,
    allow_downgrade:
      Number(app?.allow_downgrade ?? raw.allow_downgrade ?? 0) === 1,
    update_text: typeof updateTextRaw === "string" ? updateTextRaw : undefined,
    default_version: String(app?.version ?? raw.latest_ver ?? ""),
    custom_description:
      typeof customDescriptionRaw === "string" ? customDescriptionRaw : "",
    custom_field_postinstall_description:
      typeof customPostinstallDescriptionRaw === "string"
        ? customPostinstallDescriptionRaw
        : null,
    documentation_url:
      typeof (app?.documentation_url ?? raw.documentation_url) === "string"
        ? String(app?.documentation_url ?? raw.documentation_url)
        : undefined,
    custom_fields: (app?.customFields ?? raw.customFields) as
      Record<string, CustomField> | undefined,
    available_versions: availableVersions
  }
}

export async function getInstalledApps(
  cyloId?: number,
  userId?: number
): Promise<InstalledApp[]> {
  const parts: string[] = ["limit=999"]
  if (cyloId) parts.push(`cylo_id=${cyloId}`)
  if (userId) parts.push(`user_id=${userId}`)
  const query = `apps/instances?${parts.join("&")}`

  const res = await apiGet<{ items: unknown[] } | unknown[]>(query)
  const items = Array.isArray(res) ? res : (res.items ?? [])
  return items.map((raw) => mapInstalledApp(raw as Record<string, unknown>))
}

export async function getInstalledApp(id: number): Promise<InstalledApp> {
  const raw = await apiGet<Record<string, unknown>>(`apps/instances/${id}`)
  return mapInstalledApp(raw)
}

export async function revealInstalledAppCustomField(
  id: number,
  fieldId: number
): Promise<string> {
  const res = await apiGet<{ value?: unknown }>(
    `apps/instances/${id}/fields/${fieldId}/reveal`
  )

  return typeof res?.value === "string" ? res.value : ""
}

export async function getInstalledAppVncInfo(
  serverName: string,
  id: number
): Promise<InstalledAppVncInfo> {
  const response = await serverApiGet<
    InstalledAppVncInfo & { error?: string; message?: string }
  >(serverName, `app/instances/${id}/vnc`)

  if (response.error) {
    throw new Error(
      response.message
        ? `${response.error}: ${response.message}`
        : response.error
    )
  }

  return response
}

/**
 * Backend: PUT /v1/apps/instances/start/{id}
 * (PUT, not POST; action before id)
 */
export async function startApp(id: number): Promise<void> {
  return apiPut(`apps/instances/start/${id}`, undefined, {
    headers: idempotencyHeaders("app_instance.start")
  })
}

/**
 * Backend: PUT /v1/apps/instances/stop/{id}
 */
export async function stopApp(id: number): Promise<void> {
  return apiPut(`apps/instances/stop/${id}`, undefined, {
    headers: idempotencyHeaders("app_instance.stop")
  })
}

/**
 * Backend: PUT /v1/apps/instances/restart/{id}
 */
export async function restartApp(id: number): Promise<void> {
  return apiPut(`apps/instances/restart/${id}`, undefined, {
    headers: idempotencyHeaders("app_instance.restart")
  })
}

/**
 * Backend: PUT /v1/apps/instances/update/{id}
 */
export async function updateApp(
  id: number,
  versionId: number
): Promise<{ job_id: number }> {
  return apiPut<{ job_id: number }>(`apps/instances/update/${id}`, {
    version_id: versionId
  })
}

export async function uninstallApp(id: number): Promise<{ job_id: number }> {
  return apiDelete<{ job_id: number }>(`apps/instances/${id}`)
}

/**
 * Backend: POST /v1/apps/instances/switchversion/{id}
 * (no hyphen in "switchversion", id after verb)
 */
export async function switchVersion(
  id: number,
  versionId: number
): Promise<{ job_id: number }> {
  return apiPost<{ job_id: number }>(
    `apps/instances/switchversion/${id}`,
    {
      version_id: versionId
    },
    {
      headers: idempotencyHeaders("app_instance.switch_version")
    }
  )
}

export async function freezeApp(id: number): Promise<void> {
  return apiPut(`apps/instances/${id}/freeze`)
}

export async function unfreezeApp(id: number): Promise<void> {
  return apiPut(`apps/instances/${id}/unfreeze`)
}

export async function boostInstance(
  id: number,
  boostSlots: number
): Promise<void> {
  return apiPost<void>(`apps/instances/${id}/boost`, {
    boost_slots: boostSlots
  })
}

/**
 * Backend: PUT /v1/apps/instances (uses PUT to create, not POST)
 * Custom field values are sent as top-level keys alongside app_id, cylo_id, etc.
 */
export async function installApp(data: {
  app_id: number
  version_id: number
  cylo_id: number
  [key: string]: unknown
}): Promise<{ id: number }> {
  return apiPut<{ id: number }>("apps/instances", data)
}
