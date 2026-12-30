"use client"

import { useCallback, useEffect, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getLatestUiUpdateId } from "@/api/notifications/notifications"
import { WS_EVENTS } from "@/constants/events"
import { queryKeys } from "@/constants/query-keys"
import { useWsEvent } from "@/lib/websocket/hooks"
import { useWebSocket } from "@/providers/websocket-provider"

/**
 * Whether to offer a reload because a new version of the site was announced
 * after this page loaded. Each design shows its own dialog.
 *
 * The live event only reaches tabs that are connected when it is sent, so it
 * just triggers a fetch of the newest announcement. The same fetch runs each
 * time the connection opens, and when someone returns to the tab, because a
 * connection can die without the browser noticing.
 */
export function useUiUpdatePrompt() {
  const ws = useWebSocket()
  const queryClient = useQueryClient()
  const { data: latest } = useQuery({
    queryKey: queryKeys.uiUpdate,
    queryFn: getLatestUiUpdateId,
    refetchOnWindowFocus: true
  })

  // The page is newer than any announcement that was there when it loaded.
  const [seen, setSeen] = useState<number>()
  if (seen === undefined && latest !== undefined) setSeen(latest)

  const check = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.uiUpdate })
  }, [queryClient])

  useWsEvent(WS_EVENTS.UI_UPDATE, check, ws)

  // The refetch every query gets on a reconnect runs before the connection is
  // open, so it misses an announcement made in between.
  useEffect(() => {
    if (ws.isConnected) check()
  }, [ws.isConnected, check])

  return {
    open: seen !== undefined && latest !== undefined && latest > seen,
    dismiss: () => setSeen(latest)
  }
}
