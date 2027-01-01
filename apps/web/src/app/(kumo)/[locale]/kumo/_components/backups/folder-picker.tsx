"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Checkbox } from "@cloudflare/kumo"
import { WarningCircleIcon } from "@phosphor-icons/react"
import { ROOT_ID } from "@/api/files/files"
import { useDirectoryChildren } from "@/api/files/hooks/use-files"
import {
  isWithin,
  joinPath,
  SNAPSHOT_HOME,
  toggleSelection
} from "@/lib/backup-format"
import { FileTypeIcon } from "../appbox/file-icon"
import { LoadingRow } from "../ui/field-parts"
import { Crumbs, SelectedPaths } from "./picker-parts"

/** Backups leave these out: they hold other mounts, such as cloud storage. */
const NOT_BACKED_UP = "shared_mounts"

/**
 * Browse the Appbox's Home and tick the folders to back up. They are the live
 * folders, read as the Files tab reads them, so they are named by the file
 * browser's ids; a selection names them by path, from /home.
 */
export function FolderPicker({
  cyloId,
  serverName,
  selected,
  onChange
}: {
  cyloId: number
  serverName: string
  selected: string[]
  onChange: (paths: string[]) => void
}) {
  const t = useTranslations("appboxmanager.backups.picker")
  const tForm = useTranslations("appboxmanager.backups.form")
  /** The open folder and those above it, below Home. */
  const [open, setOpen] = useState<{ id: string; label: string }[]>([])
  const { data, error, isLoading } = useDirectoryChildren(
    serverName,
    cyloId,
    open.at(-1)?.id ?? ROOT_ID
  )

  const dir = open.reduce((path, f) => joinPath(path, f.label), SNAPSHOT_HOME)
  const folders = (data?.items ?? [])
    .filter((item) => item.type === "dir" && item.name !== NOT_BACKED_UP)
    .sort((a, b) => a.name.localeCompare(b.name))
  const toggle = (path: string, on: boolean) =>
    onChange(toggleSelection(selected, path, on))

  return (
    <div className="grid grid-cols-1 gap-3">
      <Crumbs
        label={tForm("openFolder")}
        crumbs={[{ id: ROOT_ID, label: t("home") }, ...open]}
        onOpen={(id) =>
          setOpen(open.slice(0, open.findIndex((f) => f.id === id) + 1))
        }
      />

      <div className="max-h-60 min-h-32 overflow-y-auto rounded-lg ring ring-kumo-hairline">
        {isLoading ? (
          <div role="status" className="p-4">
            <LoadingRow>{tForm("loadingFolders")}</LoadingRow>
          </div>
        ) : error ? (
          <div className="p-3">
            <Banner
              role="alert"
              variant="error"
              icon={<WarningCircleIcon weight="fill" />}
              text={tForm("foldersFailed")}
            />
          </div>
        ) : !folders.length ? (
          <p className="p-4 text-kumo-subtle">{tForm("noFolders")}</p>
        ) : (
          <ul className="divide-y divide-kumo-hairline">
            {folders.map((folder) => {
              const path = joinPath(dir, folder.name)
              const parent = selected.some(
                (s) => s !== path && isWithin(path, s)
              )
              return (
                <li
                  key={folder.id}
                  className="flex items-center gap-3 px-3 py-2"
                >
                  <Checkbox
                    checked={selected.includes(path) || parent}
                    disabled={parent}
                    aria-label={t("select", { name: folder.name })}
                    onCheckedChange={(on) => toggle(path, on === true)}
                  />
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left hover:underline"
                    onClick={() =>
                      setOpen([...open, { id: folder.id, label: folder.name }])
                    }
                  >
                    <FileTypeIcon
                      name={folder.name}
                      type="dir"
                      className="shrink-0"
                    />
                    <span className="truncate">{folder.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <SelectedPaths
        selected={selected}
        label={(path) => t("home") + path.slice(SNAPSHOT_HOME.length)}
        onRemove={(path) => toggle(path, false)}
        onClear={() => onChange([])}
      />
    </div>
  )
}
