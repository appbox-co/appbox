"use client"

import { useTranslations } from "next-intl"
import { Badge } from "@cloudflare/kumo"
import type { BackupRunState } from "@/api/backups/backups"

export function RunStateBadge({ state }: { state: BackupRunState }) {
  const t = useTranslations("appboxmanager.backups")
  // Running states are warnings, as Kumo shows an app that is changing.
  const variant =
    state === "complete"
      ? "success"
      : state === "failed"
        ? "error"
        : state === "skipped"
          ? "neutral"
          : "warning"
  return (
    <Badge variant={variant} appearance="dot">
      {t(`runState.${state}`)}
    </Badge>
  )
}
