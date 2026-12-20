"use client"

import { useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { ChevronRight, Home, Loader2, X } from "lucide-react"
import type { RecoveryPointApp, SnapshotEntry } from "@/api/backups/backups"
import { useSnapshotFiles } from "@/api/backups/use-backups"
import { Button } from "@/components/ui/button"
import { formatBytes } from "@/lib/utils"
import { FileIcon } from "../file-explorer/file-icon"
import { appLabel, parseApiDate } from "./backup-format"

const TOP = "/"
const HOME = "/home"
const APPS = "/private/apps/"

const join = (dir: string, name: string) => `${dir.replace(/\/$/, "")}/${name}`

/** `path` is `parent` or inside it. */
const within = (path: string, parent: string) =>
  path === parent || path.startsWith(`${parent}/`)

function Checkbox({
  checked,
  disabled,
  label,
  onChange
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onChange: (checked: boolean) => void
}) {
  return (
    <input
      type="checkbox"
      className="size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
      checked={checked}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => onChange(e.target.checked)}
    />
  )
}

/**
 * Browse a recovery point and tick the files and folders to restore. The
 * top level is Home (Docker apps' folders are in /home/apps) and each VM's
 * folder in /private/apps, as the API lists them. Other folders are read
 * from the backup on demand, so one can take a few seconds to open.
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
  const [dir, setDir] = useState(TOP)
  const { data, error, isLoading } = useSnapshotFiles(cyloId, runId, dir)

  /** Home or a VM's folder: its path and the name customers know it by. */
  function rootOf(path: string) {
    if (within(path, HOME)) return { path: HOME, label: t("home") }
    if (!path.startsWith(APPS)) return null
    const folder = path.slice(APPS.length).split("/")[0]
    const app = apps.find((a) => a.domain === folder)
    return {
      path: APPS + folder,
      label: app
        ? t("appFolder", { app: appLabel(app), domain: folder })
        : folder
    }
  }

  const root = rootOf(dir)
  const crumbs = root
    ? [
        root,
        ...dir
          .slice(root.path.length)
          .split("/")
          .filter(Boolean)
          .map((name, i, parts) => ({
            path: join(root.path, parts.slice(0, i + 1).join("/")),
            label: name
          }))
      ]
    : []

  const coveredBy = (path: string) =>
    selected.find((s) => s !== path && within(path, s))
  const isSelected = (path: string) =>
    selected.includes(path) || !!coveredBy(path)

  function toggle(path: string, on: boolean) {
    if (on) {
      // A folder replaces anything already ticked inside it.
      onChange([...selected.filter((s) => !within(s, path)), path])
    } else {
      onChange(selected.filter((s) => s !== path))
    }
  }

  const label = (path: string) => {
    const r = rootOf(path)
    return r ? `${r.label}${path.slice(r.path.length)}` : path
  }

  const entryPath = (entry: SnapshotEntry) =>
    entry.path ?? join(dir, entry.name)
  const entryName = (entry: SnapshotEntry) =>
    dir === TOP ? (rootOf(entryPath(entry))?.label ?? entry.name) : entry.name

  const listing = data && "entries" in data ? data : undefined
  const pending = isLoading || (data && "pending" in data)
  const listError =
    error?.message ||
    (data && "error_code" in data ? t("loadFailed") : undefined)

  return (
    <div className="space-y-3">
      <nav
        aria-label={t("location")}
        className="flex min-w-0 flex-wrap items-center gap-1 text-sm"
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          onClick={() => setDir(TOP)}
          aria-current={dir === TOP ? "location" : undefined}
        >
          {t("top")}
        </Button>
        {crumbs.map((c, i) => (
          <span key={c.path} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 max-w-48 truncate px-2"
              onClick={() => setDir(c.path)}
              aria-current={i === crumbs.length - 1 ? "location" : undefined}
            >
              {c.label}
            </Button>
          </span>
        ))}
      </nav>

      <div className="max-h-80 min-h-40 overflow-y-auto rounded-lg border">
        {pending ? (
          <div
            role="status"
            className="flex h-40 flex-col items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-5 animate-spin" />
            {t("reading")}
          </div>
        ) : listError ? (
          <p role="alert" className="p-4 text-sm text-destructive">
            {listError}
          </p>
        ) : !listing?.entries.length ? (
          <p className="p-4 text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y">
            {listing.entries.map((entry) => {
              const path = entryPath(entry)
              const name = entryName(entry)
              const parent = coveredBy(path)
              // A whole VM folder holds its disks, which the API won't
              // restore as files; the files inside can still be picked.
              const vmFolder = dir === TOP && entry.app_id !== undefined
              return (
                <li key={path} className="flex items-center gap-3 px-3 py-2">
                  {vmFolder ? (
                    <span aria-hidden className="size-4 shrink-0" />
                  ) : (
                    <Checkbox
                      checked={isSelected(path)}
                      disabled={!!parent}
                      label={t("select", { name })}
                      onChange={(on) => toggle(path, on)}
                    />
                  )}
                  {entry.type === "dir" ? (
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm hover:underline"
                      onClick={() => setDir(path)}
                    >
                      {path === HOME ? (
                        <Home className="size-5 shrink-0 text-blue-400" />
                      ) : (
                        <FileIcon name={entry.name} type="dir" />
                      )}
                      <span className="truncate">{name}</span>
                    </button>
                  ) : (
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                      <FileIcon name={entry.name} type="file" />
                      <span className="truncate">{name}</span>
                    </span>
                  )}
                  <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:block">
                    {entry.type === "file" && entry.size !== null
                      ? formatBytes(entry.size)
                      : ""}
                  </span>
                  <span className="hidden w-36 shrink-0 text-right text-xs text-muted-foreground md:block">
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
        <p className="text-xs text-muted-foreground">{t("truncated")}</p>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">
            {t("selectedCount", { count: selected.length })}
          </p>
          {selected.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange([])}
            >
              {t("clear")}
            </Button>
          )}
        </div>
        {selected.length > 0 && (
          <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
            {selected.map((path) => (
              <li
                key={path}
                className="flex max-w-full items-center gap-1 rounded-md border bg-muted/50 py-0.5 pl-2 pr-1 text-xs"
              >
                <span className="truncate font-mono">{label(path)}</span>
                <button
                  type="button"
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={t("unselect", { name: label(path) })}
                  onClick={() => toggle(path, false)}
                >
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
