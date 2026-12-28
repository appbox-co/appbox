"use client"

import { useTranslations } from "next-intl"
import { useMyDedicatedIpv4 } from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import { useInstalledAppVncInfo } from "@/api/installed-apps/hooks/use-installed-apps"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import type { PortAssignment } from "@/api/installed-apps/port-assignments"
import { PortAssignments } from "../installed/port-assignments"
import { canForward, customPortsOf, dedicatedEndpoints } from "./logic"

/**
 * An app's Ports tab with each port's address on the Appbox's dedicated
 * IPv4 addresses, and the custom ports that point at the app. The server
 * doesn't forward a VM's console ports, so a VM shows no address for its
 * host ports until it is known which those are.
 */
export function AppPortsWithDedicatedIpv4({ app }: { app: InstalledApp }) {
  const { data: addresses = [] } = useMyDedicatedIpv4()
  const t = useTranslations("kumo.ipv4")
  const vm = app.app_type === "vm"
  const shared = addresses.some(
    (a) => a.cylo_id === app.cylo_id && canForward(a)
  )
  const { data: vnc, isSuccess: consoleKnown } = useInstalledAppVncInfo(
    app.server_name,
    app.id,
    vm && shared
  )
  const consolePorts = [vnc?.vnc_port, vnc?.websocket_port].filter(
    (p) => p != null
  )

  const endpointsOf = (port: PortAssignment) =>
    vm && !consoleKnown
      ? []
      : dedicatedEndpoints(port, addresses, app.cylo_id, consolePorts)

  return (
    <PortAssignments
      serverName={app.server_name}
      instanceId={app.id}
      endpoints={{
        label: t("title"),
        of: endpointsOf,
        extraRows: customPortsOf(app, addresses)
      }}
    />
  )
}
