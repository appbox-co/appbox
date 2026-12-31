"use client"

import { useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Banner, Checkbox } from "@cloudflare/kumo"
import { HouseIcon, WarningCircleIcon } from "@phosphor-icons/react"
import type { RecoveryPointApp, SnapshotEntry } from "@/api/backups/backups"
import { useSnapshotFiles } from "@/api/backups/use-backups"
import {
  appLabel,
  isWithin,
  joinPath,
  parseApiDate,
  SNAPSHOT_HOME,
  SNAPSHOT_TOP,
  SNAPSHOT_VM_APPS,
  toggleSelection
} from "@/lib/backup-format"
import { formatBytes } from "@/lib/utils"
import { FileTypeIcon } from "../appbox/file-icon"
import { LoadingRow } from "../ui/field-parts"
import { Crumbs, SelectedPaths } from "./picker-parts"

/**
 * Browse a recovery point and tick the files and folders to restore. The top
 * level is Home (Docker apps' folders are in /home/apps) and each VM's folder
 * in /private/apps, as the API lists them. Other folders are read from the
 * backup on demand, so one can take a few seconds to open.
 */
export function SnapshotFilePicker({
  cyloId,
  runId,
  apps,
  selected,
  onChange
}: {
  cyloId: number
  runId: string
  apps: RecoveryPointApp[]
  selected: string[]
  onChange: (paths: string[]) => void
}) {
  const t = useTranslations("appboxmanager.backups.picker")
  const format = useFormatter()
  const [dir, setDir] = useState(SNAPSHOT_TOP)
  const { data, error, isLoading } = useSnapshotFiles(cyloId, runId, dir)

  /** Home or a VM's folder: its path and the name customers know it by. */
  function rootOf(path: string) {
    if (isWithin(path, SNAPSHOT_HOME))
      return { path: SNAPSHOT_HOME, label: t("home") }
    if (!path.startsWith(SNAPSHOT_VM_APPS)) return null
    const folder = path.slice(SNAPSHOT_VM_APPS.length).split("/")[0]
    const app = apps.find((a) => a.domain === folder)
    return {
      path: SNAPSHOT_VM_APPS + folder,
      label: app
        ? t("appFolder", { app: appLabel(app), domain: folder })
        : folder
    }
  }

  const root = rootOf(dir)
  const crumbs = root
    ? [
        { id: root.path, label: root.label },
        ...dir
          .slice(root.path.length)
          .split("/")
          .filter(Boolean)
          .map((name, i, parts) => ({
            id: joinPath(root.path, parts.slice(0, i + 1).join("/")),
            label: name
          }))
      ]
    : []

  const coveredBy = (path: string) =>
    selected.find((s) => s !== path && isWithin(path, s))
  const toggle = (path: string, on: boolean) =>
    onChange(toggleSelection(selected, path, on))

  const label = (path: string) => {
    const r = rootOf(path)
    return r ? `${r.label}${path.slice(r.path.length)}` : path
  }

  const entryPath = (entry: SnapshotEntry) =>
    entry.path ?? joinPath(dir, entry.name)
  const entryName = (entry: SnapshotEntry) =>
    dir === SNAPSHOT_TOP
      ? (rootOf(entryPath(entry))?.label ?? entry.name)
      : entry.name

  const listing = data && "entries" in data ? data : undefined
  const pending = isLoading || (data && "pending" in data)
  const listError =
    error?.message ||
    (data && "error_code" in data ? t("loadFailed") : undefined)

  return (
    <div className="grid grid-cols-1 gap-3">
      <Crumbs
        label={t("location")}
        crumbs={[{ id: SNAPSHOT_TOP, label: t("top") }, ...crumbs]}
        onOpen={setDir}
      />

      <div className="max-h-80 min-h-40 overflow-y-auto rounded-lg ring ring-kumo-hairline">
        {pending ? (
          <div role="status" className="p-4">
            <LoadingRow>{t("reading")}</LoadingRow>
          </div>
        ) : listError ? (
          <div className="p-3">
            <Banner
              role="alert"
              variant="error"
              icon={<WarningCircleIcon weight="fill" />}
              text={listError}
            />
          </div>
        ) : !listing?.entries.length ? (
          <p className="p-4 text-kumo-subtle">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-kumo-hairline">
            {listing.entries.map((entry) => {
              const path = entryPath(entry)
              const name = entryName(entry)
              const parent = coveredBy(path)
              // A whole VM folder holds its disks, which the API won't
              // restore as files; the files inside can still be picked.
              const vmFolder =
                dir === SNAPSHOT_TOP && entry.app_id !== undefined
              return (
                <li key={path} className="flex items-center gap-3 px-3 py-2">
                  {vmFolder ? (
                    <span aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <Checkbox
                      checked={selected.includes(path) || !!parent}
                      disabled={!!parent}
                      aria-label={t("select", { name })}
                      onCheckedChange={(on) => toggle(path, on === true)}
                    />
                  )}
                  {entry.type === "dir" ? (
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left hover:underline"
                      onClick={() => setDir(path)}
                    >
                      {path === SNAPSHOT_HOME ? (
                        <HouseIcon
                          aria-hidden="true"
                          size={20}
                          weight="fill"
                          className="shrink-0 text-kumo-subtle"
                        />
                      ) : (
                        <FileTypeIcon
                          name={entry.name}
                          type="dir"
                          className="shrink-0"
                        />
                      )}
                      <span className="truncate">{name}</span>
                    </button>
                  ) : (
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <FileTypeIcon
                        name={entry.name}
                        type="file"
                        className="shrink-0"
                      />
                      <span className="truncate">{name}</span>
                    </span>
                  )}
                  <span className="hidden shrink-0 text-sm text-kumo-subtle tabular-nums sm:block">
                    {entry.type === "file" && entry.size !== null
                      ? formatBytes(entry.size)
                      : ""}
                  </span>
                  <span className="hidden w-40 shrink-0 text-right text-sm text-kumo-subtle md:block">
                    {entry.mtime
                      ? format.dateTime(parseApiDate(entry.mtime), {
                          dateStyle: "medium",
                          timeStyle: "short"
                        })
                      : ""}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {listing?.truncated && (
        <p className="text-sm text-kumo-subtle">{t("truncated")}</p>
      )}

      <SelectedPaths
        selected={selected}
        label={label}
        onRemove={(path) => toggle(path, false)}
        onClear={() => onChange([])}
      />
    </div>
  )
}
