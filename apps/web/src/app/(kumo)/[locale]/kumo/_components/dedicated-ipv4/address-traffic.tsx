"use client"

import { useEffect, useState } from "react"
import { Tabs } from "@cloudflare/kumo"
import type { DedicatedIpv4Traffic } from "@/api/cylos/cylos"
import { useCyloStats } from "@/api/cylos/hooks/use-cylos"
import type { DedicatedIpv4Address } from "@/api/dedicated-ipv4/dedicated-ipv4"
import { formatBytes } from "@/lib/utils"
import { useWebSocket } from "@/providers/websocket-provider"
import {
  computeStats,
  formatMbps,
  formatMbpsTooltip,
  formatTooltipLabel,
  makeXAxisFormatter,
  TIME_RANGES
} from "../appbox/cylo-charts"
import { Panel } from "../ui/panel"
import { STATS_COLORS } from "../ui/stats-chart"
import { Metric, MetricGroup } from "../ui/stats-metric"
import { COPY } from "./copy"

/** One address's chart, and its 30-day totals once they have arrived. */
function AddressMetric({
  address,
  traffic,
  loading,
  range
}: {
  address: string
  /** Missing when the Appbox's stats have no entry for the address. */
  traffic?: DedicatedIpv4Traffic
  loading: boolean
  range: string
}) {
  const data = traffic?.network_history ?? []
  const up = computeStats(data, "upload")
  const down = computeStats(data, "download")

  return (
    <Metric
      layout="row"
      title={address}
      detail={
        traffic &&
        COPY.trafficTotals(
          formatBytes(traffic.upload_total_bytes),
          formatBytes(traffic.download_total_bytes)
        )
      }
      series={[
        {
          key: "download",
          label: COPY.download,
          color: STATS_COLORS.secondary,
          current: down.current,
          peak: down.peak,
          average: down.avg
        },
        {
          key: "upload",
          label: COPY.upload,
          color: STATS_COLORS.primary,
          current: up.current,
          peak: up.peak,
          average: up.avg
        }
      ]}
      reverseFigures
      data={data}
      state={loading ? "loading" : data.length === 0 ? "empty" : "ready"}
      format={formatMbpsTooltip}
      xAxisFormatter={makeXAxisFormatter(range)}
      yAxisFormatter={formatMbps}
      tooltipFormatter={formatMbpsTooltip}
      tooltipLabelFormatter={formatTooltipLabel}
      yAxisWidth={88}
    />
  )
}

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

  useEffect(() => {
    if (serverName) {
      sendToServer(
        { action: "stats_range", channel: `cylo:${cyloId}`, range },
        serverName
      )
    }
  }, [cyloId, serverName, range, sendToServer])

  return addresses.map((address) => (
    <AddressMetric
      key={address.id}
      address={address.address}
      traffic={stats?.dedicated_ipv4?.find(
        (t) => t.address === address.address
      )}
      loading={!stats}
      range={range}
    />
  ))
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
      title={COPY.trafficTitle}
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
        {COPY.trafficDescription}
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
