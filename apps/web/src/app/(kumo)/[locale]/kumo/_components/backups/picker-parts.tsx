"use client"

import { useTranslations } from "next-intl"
import { Button } from "@cloudflare/kumo"
import { CaretRightIcon, XIcon } from "@phosphor-icons/react"

/* What the pickers of files in a backup and of folders to back up share. */

/** Where the picker is, with a button for each folder above it. */
export function Crumbs({
  label,
  crumbs,
  onOpen
}: {
  label: string
  crumbs: { id: string; label: string }[]
  onOpen: (id: string) => void
}) {
  return (
    <nav
      aria-label={label}
      className="flex min-w-0 flex-wrap items-center gap-0.5"
    >
      {crumbs.map((c, i) => (
        <span key={c.id} className="flex min-w-0 items-center gap-0.5">
          {i > 0 && (
            <CaretRightIcon
              aria-hidden="true"
              size={12}
              className="shrink-0 text-kumo-subtle"
            />
          )}
          <Button
            size="sm"
            variant="ghost"
            className="max-w-48"
            onClick={() => onOpen(c.id)}
            aria-current={i === crumbs.length - 1 ? "location" : undefined}
          >
            <span className="truncate">{c.label}</span>
          </Button>
        </span>
      ))}
    </nav>
  )
}

/** The chosen files and folders, each with a button to take it out. */
export function SelectedPaths({
  selected,
  label,
  onRemove,
  onClear
}: {
  selected: string[]
  /** The path as customers know it. */
  label: (path: string) => string
  onRemove: (path: string) => void
  onClear: () => void
}) {
  const t = useTranslations("appboxmanager.backups.picker")
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">
          {t("selectedCount", { count: selected.length })}
        </p>
        {selected.length > 0 && (
          <Button size="sm" variant="ghost" onClick={onClear}>
            {t("clear")}
          </Button>
        )}
      </div>
      {selected.length > 0 && (
        <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
          {selected.map((path) => (
            <li
              key={path}
              className="flex max-w-full items-center gap-1 rounded-md bg-kumo-tint py-0.5 pr-1 pl-2 text-sm"
            >
              <span className="truncate font-mono text-[0.9em]">
                {label(path)}
              </span>
              <Button
                size="xs"
                variant="ghost"
                shape="square"
                icon={XIcon}
                aria-label={t("unselect", { name: label(path) })}
                onClick={() => onRemove(path)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
