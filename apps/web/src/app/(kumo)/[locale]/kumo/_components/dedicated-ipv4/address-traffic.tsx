"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Tabs } from "@cloudflare/kumo"
import { useCyloStats } from "@/api/cylos/hooks/use-cylos"
import type { DedicatedIpv4Address } from "@/api/dedicated-ipv4/dedicated-ipv4"
import { formatBytes } from "@/lib/utils"
import { useWebSocket } from "@/providers/websocket-provider"
import { NetworkMetric, TIME_RANGES } from "../appbox/cylo-charts"
import { Panel } from "../ui/panel"
import { MetricGroup } from "../ui/stats-metric"

/**
 * The addresses on one Appbox. Their numbers come with the Appbox's stats,
 * so this asks its server for the range shown.
 */
function AppboxTraffic({
  cyloId,
  serverName,
  addresses,
  range
}: {
  cyloId: number
  serverName?: string
  addresses: readonly DedicatedIpv4Address[]
  range: string
}) {
  const { data: stats } = useCyloStats(cyloId, range)
  const { sendToServer } = useWebSocket()
  const t = useTranslations("kumo.ipv4")

  useEffect(() => {
    if (serverName) {
      sendToServer(
        { action: "stats_range", channel: `cylo:${cyloId}`, range },
        serverName
      )
    }
  }, [cyloId, serverName, range, sendToServer])

  return addresses.map((address) => {
    const traffic = stats?.dedicated_ipv4?.find(
      (t) => t.address === address.address
    )
    const data = traffic?.network_history ?? []
    return (
      <NetworkMetric
        key={address.id}
        title={address.address}
        detail={
          traffic &&
          t("trafficTotals", {
            up: formatBytes(traffic.upload_total_bytes),
            down: formatBytes(traffic.download_total_bytes)
          })
        }
        data={data}
        state={!stats ? "loading" : data.length === 0 ? "empty" : "ready"}
        range={range}
      />
    )
  })
}

/**
 * The traffic of each address over a chosen range, with its 30-day totals.
 * Connecting to the servers and subscribing to the Appboxes' channels are
 * left to the page around it.
 */
export function AddressTraffic({
  addresses,
  servers
}: {
  /** Addresses on an Appbox, in the order to show them. */
  addresses: readonly DedicatedIpv4Address[]
  /** Appbox id → the name of the server it is on. */
  servers: ReadonlyMap<number, string>
}) {
  const t = useTranslations("kumo.ipv4")
  const [range, setRange] = useState("24h")

  const byAppbox = new Map<number, DedicatedIpv4Address[]>()
  for (const address of addresses) {
    if (address.cylo_id === null) continue
    const list = byAppbox.get(address.cylo_id) ?? []
    list.push(address)
    byAppbox.set(address.cylo_id, list)
  }
  if (byAppbox.size === 0) return null

  return (
    <Panel
      title={t("trafficTitle")}
      flush
      action={
        <Tabs
          size="sm"
          tabs={TIME_RANGES}
          value={range}
          onValueChange={setRange}
        />
      }
    >
      <p className="border-b border-kumo-hairline px-4 py-3 text-kumo-subtle">
        {t("trafficDescription")}
      </p>
      <MetricGroup layout="row">
        {[...byAppbox].map(([cyloId, list]) => (
          <AppboxTraffic
            key={cyloId}
            cyloId={cyloId}
            serverName={servers.get(cyloId)}
            addresses={list}
            range={range}
          />
        ))}
      </MetricGroup>
    </Panel>
  )
}
