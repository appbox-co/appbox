"use client"

import { useEffect, useMemo } from "react"
import { useTranslations } from "next-intl"
import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
import { useMyDedicatedIpv4 } from "@/api/dedicated-ipv4/hooks/use-dedicated-ipv4"
import { ROUTES } from "@/constants/routes"
import { useWebSocket } from "@/providers/websocket-provider"
import { useAccountShell } from "../_lib/use-account-shell"
import { AppShell } from "../../_components/app-shell"
import { DedicatedIpv4View } from "../../_components/dedicated-ipv4/dedicated-ipv4-view"
import { useDedicatedIpv4Enabled } from "../../_components/dedicated-ipv4/use-dedicated-ipv4-enabled"
import { Panel } from "../../_components/ui/panel"

/** Kumo's dedicated IPv4 page, on live account data (Launch Week day 4). */
export default function KumoDedicatedIpv4Page() {
  const t = useTranslations("kumo.ipv4")
  const { shell } = useAccountShell()
  const enabled = useDedicatedIpv4Enabled()
  const { data: addresses } = useMyDedicatedIpv4()
  const { data: cylos } = useCylosSummary()
  const { connectToServers, disconnectFromServer, subscribe, unsubscribe } =
    useWebSocket()

  // The traffic charts come with each Appbox's stats, so connect to the
  // servers of the Appboxes that have an address and subscribe to them.
  // Keyed on a string ("2:srv05 7:srv01") so that editing an address doesn't
  // subscribe again, which would drop the range the charts asked for.
  const watched = useMemo(() => {
    const ids = new Set(addresses?.map((address) => address.cylo_id))
    return (cylos ?? [])
      .filter((cylo) => ids.has(cylo.id))
      .map((cylo) => `${cylo.id}:${cylo.server_name}`)
      .join(" ")
  }, [addresses, cylos])

  useEffect(() => {
    if (!enabled || !watched) return
    const appboxes = watched.split(" ").map((pair) => pair.split(":"))
    const servers = [
      ...new Set(appboxes.map(([, server]) => server).filter(Boolean))
    ]
    connectToServers(servers)
    appboxes.forEach(([id]) => subscribe(`cylo:${id}`))
    return () => {
      appboxes.forEach(([id]) => unsubscribe(`cylo:${id}`))
      servers.forEach((name) => disconnectFromServer(name))
    }
  }, [
    enabled,
    watched,
    connectToServers,
    disconnectFromServer,
    subscribe,
    unsubscribe
  ])

  return (
    <AppShell
      width="wide"
      title={t("title")}
      currentDesignHref={ROUTES.DEDICATED_IPV4}
      {...shell}
    >
      {enabled ? (
        <DedicatedIpv4View />
      ) : (
        <Panel title={t("title")}>
          <p className="text-kumo-subtle">{t("notAvailable")}</p>
        </Panel>
      )}
    </AppShell>
  )
}
