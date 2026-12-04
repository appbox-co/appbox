"use client"

import { useCylosSummary } from "@/api/cylos/hooks/use-cylos"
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

/**
 * Whether one Appbox's pages show dedicated IPv4: the account sees it, and
 * the Appbox's server can give it an address. Until the Appbox list has
 * loaded, the answer is no.
 */
export function useDedicatedIpv4ForAppbox(cyloId: number | undefined) {
  const enabled = useDedicatedIpv4Enabled()
  const { data: cylos } = useCylosSummary()
  return (
    enabled &&
    !!cylos?.find((cylo) => cylo.id === cyloId)?.dedicated_ipv4_available
  )
}
