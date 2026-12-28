"use client"

import { useCallback, useState } from "react"
import { getCylosSummary } from "@/api/cylos/cylos"
import { getInstalledApps } from "@/api/installed-apps/installed-apps"
import { getPinnedApps } from "@/api/pinned-apps/pinned-apps"
import type { VisitorSession } from "@/app/api/auth/session/route"
import type { AccountSearchData } from "../search-groups"
import { stripAppsByCylo } from "../ui/app-strip"

async function fetchAccount(): Promise<AccountSearchData | null> {
  const response = await fetch("/api/auth/session", { cache: "no-store" })
  const session: VisitorSession | null = response.ok
    ? await response.json()
    : null
  if (!session) return null

  const [cylos, installedApps] = await Promise.all([
    getCylosSummary(session.id),
    getInstalledApps(undefined, session.id)
  ])
  // Pins only decide the order, so the search does without them if it must.
  const pins = await Promise.all(
    cylos.map((cylo) => getPinnedApps(cylo.id).catch(() => undefined))
  )
  return {
    cylos,
    appsByCylo: stripAppsByCylo(cylos, pins, installedApps),
    isAdmin: session.isAdmin
  }
}

/**
 * The Appboxes and apps of a signed-in visitor to the public pages. Those pages
 * are the same for everyone, so the browser asks who is signed in, once the
 * search opens. Until there is an answer, the search has the public groups.
 *
 * Not React Query: its provider sends a 401 to the sign-in page, which is rate
 * limited, and a public page must never do that.
 */
export function useVisitorAccount() {
  const [account, setAccount] = useState<AccountSearchData | null>(null)
  const load = useCallback(() => {
    if (account) return
    fetchAccount().then(setAccount, (error) =>
      console.error("The account couldn't be loaded for the search:", error)
    )
  }, [account])

  return { account, load }
}
