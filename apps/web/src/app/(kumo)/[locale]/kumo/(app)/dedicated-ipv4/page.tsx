"use client"

import { useEffect, useMemo } from "react"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import { useMyDedicatedIpv4 } from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import { ROUTES } from "@/constants/routes"
import { useWebSocket } from "@/providers/websocket-provider"
import { useAccountShell } from "../_lib/use-account-shell"
import { AppShell } from "../../_components/app-shell"
import { COPY } from "../../_components/dedicated-ipv4/copy"
import { DedicatedIpv4View } from "../../_components/dedicated-ipv4/dedicated-ipv4-view"
import { useDedicatedIpv4Enabled } from "../../_components/dedicated-ipv4/use-dedicated-ipv4-enabled"
import { Panel } from "../../_components/ui/panel"

/** Kumo's dedicated IPv4 page, on live account data (Launch Week day 4). */
export default function KumoDedicatedIpv4Page() {
  const { shell } = useAccountShell()
  const enabled = useDedicatedIpv4Enabled()
  const { data: addresses } = useMyDedicatedIpv4()
  const { data: cylos } = useCylosSummary()
  const { connectToServers, disconnectFromServer, subscribe, unsubscribe } =
    useWebSocket()

  // The traffic charts come with each Appbox's stats, so connect to the
  // servers of the Appboxes that have an address and subscribe to them.
  const appboxes = useMemo(() => {
    const ids = new Set(addresses?.map((address) => address.cylo_id))
    return (cylos ?? []).filter((cylo) => ids.has(cylo.id))
  }, [addresses, cylos])

  useEffect(() => {
    if (!enabled || appboxes.length === 0) return
    const servers = [
      ...new Set(appboxes.map((cylo) => cylo.server_name).filter(Boolean))
    ]
    connectToServers(servers)
    appboxes.forEach((cylo) => subscribe(`cylo:${cylo.id}`))
    return () => {
      appboxes.forEach((cylo) => unsubscribe(`cylo:${cylo.id}`))
      servers.forEach((name) => disconnectFromServer(name))
    }
  }, [
    enabled,
    appboxes,
    connectToServers,
    disconnectFromServer,
    subscribe,
    unsubscribe
  ])

  return (
    <AppShell
      width="wide"
      title={COPY.title}
      currentDesignHref={ROUTES.DEDICATED_IPV4}
      {...shell}
    >
      {enabled ? (
        <DedicatedIpv4View />
      ) : (
        <Panel title={COPY.title}>
          <p className="text-kumo-subtle">{COPY.notAvailable}</p>
        </Panel>
      )}
    </AppShell>
  )
}
