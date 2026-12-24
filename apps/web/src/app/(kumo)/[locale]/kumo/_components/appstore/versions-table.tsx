"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Table } from "@cloudflare/kumo"
import { PageControls } from "../ui/paged-rows"
import { useDayFormat } from "../ui/short-date"

const VERSIONS_PER_PAGE = 5

/** What the table shows of a version, from the App Store or the public feed. */
export interface VersionRow {
  id: number
  version: string
  app_slots: number | null
  memory: number
  cpus: number
  created_at: string
  changes: string | null
}

/** 0 means "no limit" for a version's base memory and CPUs. */
function limit(value: number | undefined, unlimited: string) {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount)) return "—"
  return amount === 0 ? unlimited : String(amount)
}

/**
 * An app's versions, five to a page: what each needs, when it was added and
 * what changed. The App Store's app page and the public app page both use it.
 */
export function VersionsTable<Row extends VersionRow>({
  versions,
  fallbackSlots,
  current,
  notesShownAbove
}: {
  versions: Row[]
  /** The app's slots, for versions that don't set their own. */
  fallbackSlots: number
  /** The version installs use, marked Default. */
  current?: Row
  /** A version whose notes the page shows in full, so they aren't repeated. */
  notesShownAbove?: Row
}) {
  const t = useTranslations("appstore")
  const tKumo = useTranslations("kumo.appstore")
  const formatDay = useDayFormat()
  const [page, setPage] = useState(1)
  const rows = versions.slice(
    (page - 1) * VERSIONS_PER_PAGE,
    page * VERSIONS_PER_PAGE
  )

  return (
    <div className="grid grid-cols-1">
      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>{t("app.version")}</Table.Head>
              <Table.Head>{tKumo("appSlots")}</Table.Head>
              <Table.Head className="hidden sm:table-cell">
                {t("app.baseMemory")}
              </Table.Head>
              <Table.Head className="hidden sm:table-cell">
                {t("app.baseCpus")}
              </Table.Head>
              <Table.Head className="hidden md:table-cell">
                {t("app.added")}
              </Table.Head>
              <Table.Head className="hidden lg:table-cell">
                {t("app.changes")}
              </Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((version) => {
              const slots = Number(version.app_slots ?? 0)
              return (
                <Table.Row key={version.id}>
                  <Table.Cell className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[0.9em] font-medium">
                        {version.version}
                      </span>
                      {version === current && (
                        <Badge variant="secondary">{tKumo("default")}</Badge>
                      )}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="tabular-nums">
                    {slots > 0 ? slots : fallbackSlots}
                  </Table.Cell>
                  <Table.Cell className="hidden tabular-nums sm:table-cell">
                    {limit(version.memory, tKumo("unlimited"))}
                  </Table.Cell>
                  <Table.Cell className="hidden tabular-nums sm:table-cell">
                    {limit(version.cpus, tKumo("unlimited"))}
                  </Table.Cell>
                  <Table.Cell className="hidden whitespace-nowrap text-kumo-subtle md:table-cell">
                    {formatDay(version.created_at)}
                  </Table.Cell>
                  <Table.Cell className="hidden text-kumo-subtle lg:table-cell">
                    <span className="line-clamp-2">
                      {version === notesShownAbove
                        ? ""
                        : version.changes || "—"}
                    </span>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>
      {versions.length > VERSIONS_PER_PAGE && (
        <div className="border-t border-kumo-hairline p-3">
          <PageControls
            page={page}
            setPage={setPage}
            perPage={VERSIONS_PER_PAGE}
            total={versions.length}
            controls="simple"
          />
        </div>
      )}
    </div>
  )
}
