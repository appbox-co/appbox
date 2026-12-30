"use client"

import { useCallback, useState } from "react"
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
 * just triggers a fetch of the newest announcement. The same fetch runs after a
 * reconnect, like every query, and when someone returns to the tab.
 */
export function useUiUpdatePrompt() {
  const ws = useWebSocket()
  const queryClient = useQueryClient()
  const { data: latest } = useQuery({
    queryKey: queryKeys.notifications.uiUpdate,
    queryFn: getLatestUiUpdateId,
    refetchOnWindowFocus: true
  })

  // The page is newer than any announcement that was there when it loaded.
  const [seen, setSeen] = useState<number>()
  if (seen === undefined && latest !== undefined) setSeen(latest)

  useWsEvent(
    WS_EVENTS.UI_UPDATE,
    useCallback(() => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.uiUpdate
      })
    }, [queryClient]),
    ws
  )

  return {
    open: seen !== undefined && latest !== undefined && latest > seen,
    dismiss: () => setSeen(latest)
  }
}
