"use client"

import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { useAuth } from "@/providers/auth-provider"

/**
 * Whether the signed-in account sees Connected apps: admins before Launch
 * Week day 5, everyone after. The page and its sidebar link both ask here.
 */
export function useConnectedAppsEnabled() {
  const { isAdmin } = useAuth()
  return isNextLaunchWeekEnabled("day_5", isAdmin)
}
