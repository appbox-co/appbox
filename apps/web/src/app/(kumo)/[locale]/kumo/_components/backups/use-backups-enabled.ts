"use client"

import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { useAuth } from "@/providers/auth-provider"

/** Backups are open to this account: admins before launch, everyone after. */
export function useBackupsEnabled() {
  const { isAdmin } = useAuth()
  return isNextLaunchWeekEnabled("appbox_backups", isAdmin)
}
