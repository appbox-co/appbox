"use client"

import { useCallback, useState } from "react"
import { useTranslations } from "next-intl"
import { deleteUiUpdateNotifications } from "@/api/notifications/notifications"
import { WS_EVENTS } from "@/constants/events"
import { useWsEvent } from "@/lib/websocket/hooks"
import type { NotificationCreatedData } from "@/lib/websocket/types"
import { useWebSocket } from "@/providers/websocket-provider"
import { ActionDialog } from "./ui/actions-dialog"

/**
 * Offers a reload when we announce a new version of the site, so nobody stays
 * on an old one. The same events and wording as the older design's dialog.
 */
export function UiUpdateDialog() {
  const t = useTranslations("dashboard.notifications")
  const ws = useWebSocket()
  const [open, setOpen] = useState(false)

  const announce = useCallback(() => {
    setOpen(true)
    // The announcement has done its job, so it leaves the notification list.
    void deleteUiUpdateNotifications().catch(() => {})
  }, [])

  useWsEvent<NotificationCreatedData>(
    WS_EVENTS.NOTIFICATION_CREATED,
    useCallback(
      (data) => {
        if (data.type === "UIUpdate") announce()
      },
      [announce]
    ),
    ws
  )
  useWsEvent(WS_EVENTS.UI_UPDATE, announce, ws)

  return (
    <ActionDialog
      open={open}
      onOpenChange={setOpen}
      title={t("ui_update_title")}
      description={t("ui_update_description")}
      cancelLabel={t("refresh_later")}
      onCancel={() => setOpen(false)}
      confirmLabel={t("refresh_now")}
      onConfirm={() => window.location.reload()}
    />
  )
}
