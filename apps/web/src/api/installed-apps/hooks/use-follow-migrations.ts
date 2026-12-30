"use client"

import { useEffect } from "react"
import type { CyloSummary } from "@/api/cylos/cylos"
import { useWebSocket } from "@/providers/websocket-provider"

/**
 * Keeps a page that lists apps up to date while an Appbox is migrated. Its
 * progress events say when the apps can be controlled, and they reach only
 * the clients that are subscribed to the Appbox.
 */
export function useFollowMigrations(cylos?: CyloSummary[]) {
  const { subscribe, unsubscribe } = useWebSocket()
  const migrating = (cylos ?? [])
    .filter((cylo) => cylo.is_migrating)
    .map((cylo) => `cylo:${cylo.id}`)
    .join()

  useEffect(() => {
    if (!migrating) return
    const channels = migrating.split(",")
    channels.forEach((channel) => subscribe(channel))
    return () => channels.forEach((channel) => unsubscribe(channel))
  }, [migrating, subscribe, unsubscribe])
}
