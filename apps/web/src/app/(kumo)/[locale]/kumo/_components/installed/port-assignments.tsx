"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Empty, InputGroup, Table } from "@cloudflare/kumo"
import { MagnifyingGlassIcon, PlugsIcon } from "@phosphor-icons/react"
import { usePortAssignments } from "@/api/installed-apps/hooks/use-port-assignments"
import type { PortAssignment } from "@/api/installed-apps/port-assignments"
import { EMPTY_IN_CARD } from "../shared"
import { PageFooter, usePagedRows } from "../ui/paged-rows"
import { Panel } from "../ui/panel"
import { LinesSkeleton } from "../ui/skeletons"
import { SortHead, type Comparator } from "../ui/sort-head"

interface PortAssignmentsProps {
  serverName: string
  instanceId: number
  /**
   * Other addresses each port answers on, such as dedicated IPv4, in a
   * column of their own. The column shows once a port has one. `extraRows`
   * are ports that answer only at such an address, such as custom ports:
   * they have no host port.
   */
  endpoints?: {
    label: string
    of: (port: PortAssignment) => string[]
    extraRows?: ExtraRow[]
  }
}

interface ExtraRow {
  id: number
  internal_port: string
  protocol: string
  at: string
}

/** A host port, or an extra row, with the other addresses it answers on. */
interface Row {
  key: string
  internal_ip: string | null
  host_ip: string | null
  internal_port: number | string
  host_port: number | null
  protocol: string | null
  at: string[]
}

type Column =
  "internal_ip" | "host_ip" | "internal_port" | "host_port" | "protocol"

const COLUMNS: { key: Column; labelKey: string; upper?: boolean }[] = [
  { key: "internal_ip", labelKey: "internalIp" },
  { key: "host_ip", labelKey: "hostIp" },
  { key: "internal_port", labelKey: "internalPort" },
  { key: "host_port", labelKey: "hostPort" },
  { key: "protocol", labelKey: "protocol", upper: true }
]

function compare(a: Row, b: Row, key: Column) {
  const left = a[key]
  const right = b[key]
  if (typeof left === "number" && typeof right === "number") return left - right
  return String(left ?? "").localeCompare(String(right ?? ""), undefined, {
    numeric: true
  })
}

const SORTERS = Object.fromEntries(
  COLUMNS.map(({ key }) => [key, (a: Row, b: Row) => compare(a, b, key)])
) as Record<Column, Comparator<Row>>

/** The ports this app has been given on its server: searchable, sortable, 25 to a page. */
export function PortAssignments({
  serverName,
  instanceId,
  endpoints
}: PortAssignmentsProps) {
  const t = useTranslations("appboxmanager.appDetail")
  const { data: ports = [], isLoading } = usePortAssignments(
    serverName,
    instanceId
  )
  const [query, setQuery] = useState("")
  const all: Row[] = [
    ...ports.map((port) => ({
      ...port,
      key: `host-${port.id}`,
      at: endpoints?.of(port) ?? []
    })),
    ...(endpoints?.extraRows ?? []).map(({ id, at, ...port }) => ({
      ...port,
      key: `extra-${id}`,
      internal_ip: null,
      host_ip: null,
      host_port: null,
      at: [at]
    }))
  ]
  const showEndpoints = all.some((row) => row.at.length > 0)

  const needle = query.trim().toLowerCase()
  const matches = needle
    ? all.filter(
        (row) =>
          COLUMNS.some(({ key }) =>
            String(row[key] ?? "")
              .toLowerCase()
              .includes(needle)
          ) || row.at.some((at) => at.includes(needle))
      )
    : all
  const { rows, sort, sortBy, firstPage, pager } = usePagedRows(matches, {
    sorters: SORTERS,
    perPage: 25
  })

  return (
    <Panel
      title={t("tabPorts")}
      count={isLoading ? undefined : all.length}
      flush
    >
      <div className="border-b border-kumo-hairline p-3">
        <InputGroup className="w-full max-w-xs">
          <InputGroup.Addon>
            <MagnifyingGlassIcon />
          </InputGroup.Addon>
          <InputGroup.Input
            value={query}
            placeholder={t("searchPorts")}
            aria-label={t("searchPorts")}
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value)
              firstPage()
            }}
          />
        </InputGroup>
      </div>

      {isLoading ? (
        <LinesSkeleton />
      ) : rows.length === 0 ? (
        <Empty
          className={EMPTY_IN_CARD}
          size="sm"
          icon={<PlugsIcon size={32} />}
          title={t("noPortAssignments")}
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <Table.Header>
              <Table.Row>
                {COLUMNS.map((column) => (
                  <SortHead
                    key={column.key}
                    label={t(column.labelKey)}
                    sortKey={column.key}
                    sort={sort}
                    onSort={sortBy}
                  />
                ))}
                {showEndpoints && <Table.Head>{endpoints?.label}</Table.Head>}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row key={row.key}>
                  {COLUMNS.map((column) => (
                    <Table.Cell
                      key={column.key}
                      className={
                        column.upper
                          ? "font-mono text-[0.9em] uppercase"
                          : "font-mono text-[0.9em] tabular-nums"
                      }
                    >
                      {row[column.key] ?? "—"}
                    </Table.Cell>
                  ))}
                  {showEndpoints && (
                    <Table.Cell className="font-mono text-[0.9em] tabular-nums">
                      {row.at.map((at) => (
                        <div key={at}>{at}</div>
                      ))}
                      {row.at.length === 0 && "—"}
                    </Table.Cell>
                  )}
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
      )}

      <PageFooter pager={pager} fixedSize />
    </Panel>
  )
}
