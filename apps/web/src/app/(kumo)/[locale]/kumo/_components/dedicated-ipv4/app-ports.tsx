"use client"

import { useMyDedicatedIpv4 } from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import { useInstalledAppVncInfo } from "@/api/installed-apps/hooks/use-installed-apps"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import type { PortAssignment } from "@/api/installed-apps/port-assignments"
import { PortAssignments } from "../installed/port-assignments"
import { COPY } from "./copy"
import { dedicatedEndpoints } from "./logic"

/**
 * An app's Ports tab with each port's address on the Appbox's dedicated
 * IPv4 addresses. The server doesn't forward a VM's console ports, so a VM
 * shows none until it is known which those are.
 */
export function AppPortsWithDedicatedIpv4({ app }: { app: InstalledApp }) {
  const { data: addresses = [] } = useMyDedicatedIpv4()
  const vm = app.app_type === "vm"
  const { data: vnc, isSuccess: consoleKnown } = useInstalledAppVncInfo(
    app.server_name,
    app.id,
    vm
  )
  const consolePorts = [vnc?.vnc_port, vnc?.websocket_port]

  const endpointsOf = (port: PortAssignment) =>
    vm && (!consoleKnown || consolePorts.includes(port.host_port))
      ? []
      : dedicatedEndpoints(port, addresses, app.cylo_id)

  return (
    <PortAssignments
      serverName={app.server_name}
      instanceId={app.id}
      endpoints={{ label: COPY.title, of: endpointsOf }}
    />
  )
}
