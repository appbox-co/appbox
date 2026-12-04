"use client"

import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { useAuth } from "@/providers/auth-provider"

/**
 * Whether the signed-in account sees dedicated IPv4: admins before Launch
 * Week day 4, everyone after. The page, its sidebar link, the Appbox tab and
 * the app panel all ask here, so they open together.
 */
export function useDedicatedIpv4Enabled() {
  const { isAdmin } = useAuth()
  return isNextLaunchWeekEnabled("day_4", isAdmin)
}
