"use client"

import { useTranslations } from "next-intl"
import { Button, DropdownMenu } from "@cloudflare/kumo"
import {
  DotsThreeIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  TrashIcon
} from "@phosphor-icons/react"
import type { FileItem } from "@/api/files/files"

interface FileActionsMenuProps {
  item: FileItem
  onRename: (item: FileItem) => void
  onDelete: (item: FileItem) => void
  onDownload: (item: FileItem) => void
}

/**
 * The "…" button of a file or folder and its menu: download (files only),
 * rename and delete. An action the server doesn't allow is greyed out. When it
 * allows none, the menu says why: the item is one of Appbox's own folders, such
 * as `apps`, or was made by an app that runs as another user.
 */
export function FileActionsMenu({
  item,
  onRename,
  onDelete,
  onDownload
}: FileActionsMenuProps) {
  const t = useTranslations("appboxmanager.fileExplorer")
  const tKumo = useTranslations("kumo.appbox")
  const { canDownload, canRename, canDelete } = item.capabilities
  const readOnly = !canDownload && !canRename && !canDelete

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        render={
          <Button
            variant="ghost"
            size="sm"
            shape="square"
            icon={DotsThreeIcon}
            aria-label={tKumo("itemActions", { name: item.name })}
          />
        }
      />
      <DropdownMenu.Content align="end">
        <DropdownMenu.Group>
          {readOnly && (
            // Kumo indents a label to line up with the text of rows that have
            // an icon; pl-2! keeps this sentence at the menu's edge.
            <DropdownMenu.Label className="max-w-64 pl-2! font-normal text-kumo-subtle">
              {tKumo("itemReadOnly")}
            </DropdownMenu.Label>
          )}
          {item.type === "file" && (
            <DropdownMenu.Item
              icon={DownloadSimpleIcon}
              disabled={!canDownload}
              onClick={() => onDownload(item)}
            >
              {t("download")}
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item
            icon={PencilSimpleIcon}
            disabled={!canRename}
            onClick={() => onRename(item)}
          >
            {t("rename")}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            icon={TrashIcon}
            variant="danger"
            disabled={!canDelete}
            onClick={() => onDelete(item)}
          >
            {t("delete")}
          </DropdownMenu.Item>
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}
