"use client"

import { useCallback, useRef, useState } from "react"
import { deleteUiUpdateNotifications } from "@/api/notifications/notifications"
import { WS_EVENTS } from "@/constants/events"
import { useWsEvent } from "@/lib/websocket/hooks"
import type { NotificationCreatedData } from "@/lib/websocket/types"
import { useWebSocket } from "@/providers/websocket-provider"

/**
 * Whether to offer a reload because a new version of the site was announced.
 * Each design shows its own dialog.
 */
export function useUiUpdatePrompt() {
  const ws = useWebSocket()
  const [open, setOpen] = useState(false)
  const handledNotificationIds = useRef<Set<number>>(new Set())

  const handleUiUpdate = useCallback((notificationId?: number) => {
    if (typeof notificationId === "number") {
      if (handledNotificationIds.current.has(notificationId)) return
      handledNotificationIds.current.add(notificationId)
    }

    setOpen(true)
    void deleteUiUpdateNotifications().catch(() => {
      // Best-effort cleanup only; do not block the refresh prompt.
    })
  }, [])

  useWsEvent<NotificationCreatedData>(
    WS_EVENTS.NOTIFICATION_CREATED,
    useCallback(
      (data) => {
        if (data.type === "UIUpdate") {
          handleUiUpdate(data.id)
        }
      },
      [handleUiUpdate]
    ),
    ws
  )

  useWsEvent(
    WS_EVENTS.UI_UPDATE,
    useCallback(() => {
      handleUiUpdate()
    }, [handleUiUpdate]),
    ws
  )

  return { open, setOpen }
}
