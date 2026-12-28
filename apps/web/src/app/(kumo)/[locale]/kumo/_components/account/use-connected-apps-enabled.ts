"use client"

import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { useAuth } from "@/providers/auth-provider"

/**
 * Whether the signed-in account sees Connected apps: admins before Launch
 * Week day 5, everyone after. The page and its sidebar link both ask here.
 */
export function useConnectedAppsEnabled() {
  return isConnectedAppsEnabled(useAuth().isAdmin)
}

/** The same for a page outside the dashboard, which has no `useAuth`. */
export function isConnectedAppsEnabled(isAdmin: boolean) {
  return isNextLaunchWeekEnabled("day_5", isAdmin)
}
