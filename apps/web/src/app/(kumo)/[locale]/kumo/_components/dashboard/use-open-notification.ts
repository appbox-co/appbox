"use client"

import { useMarkRead } from "@/api/notifications/hooks/use-notifications"
import type { Notification } from "@/api/notifications/notifications"
import { useRouter } from "@/i18n/routing"
import { notificationRoute } from "./notifications"

/** Marks a notification as read and goes to its page, if it has one. */
export function useOpenNotification() {
  const router = useRouter()
  const markRead = useMarkRead()

  return (notification: Notification) => {
    if (!notification.is_read) markRead.mutate(notification.id)
    const route = notificationRoute(notification)
    if (route) router.push(route)
  }
}
