"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, cn, Loader, Popover } from "@cloudflare/kumo"
import { BellIcon, CheckIcon, ChecksIcon } from "@phosphor-icons/react"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { useInstalledApps } from "@/api/installed-apps/hooks/use-installed-apps"
import {
  flattenNotifications,
  useInfiniteNotifications,
  useMarkAllRead,
  useUnreadCount
} from "@/api/notifications/hooks/use-notifications"
import type { Notification } from "@/api/notifications/notifications"
import { getNotificationSubtext } from "@/components/dashboard/notification-helpers"
import { AppIcon } from "../ui/app-icon"
import { useRelativeTime } from "../ui/short-date"
import { notificationMenuIcon, notificationRoute } from "./notifications"
import { useOpenNotification } from "./use-open-notification"

function RowIcon({
  notification,
  app
}: {
  notification: Notification
  /** The app it is about, while that is still installed. */
  app?: InstalledApp
}) {
  const { icon: TypeIcon, alertClassName } = notificationMenuIcon(notification)
  if (app && !alertClassName) {
    return <AppIcon icon={app.icon_image} name={app.display_name} />
  }
  return (
    <TypeIcon
      size={16}
      weight={alertClassName ? "fill" : "regular"}
      className={alertClassName}
    />
  )
}

function NotificationRow({
  notification,
  app,
  onOpen
}: {
  notification: Notification
  app?: InstalledApp
  onOpen: () => void
}) {
  const t = useTranslations("dashboard.notifications")
  const relativeTime = useRelativeTime()
  const detail = getNotificationSubtext(
    t,
    notification.type,
    notification.action
  )

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-start outline-none hover:bg-kumo-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kumo-brand"
      >
        <span className="flex h-lh w-5 shrink-0 items-center justify-center text-kumo-subtle">
          <RowIcon notification={notification} app={app} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block wrap-break-word",
              !notification.is_read && "font-medium"
            )}
          >
            {notification.content}
          </span>
          {detail && (
            <span className="line-clamp-2 text-kumo-subtle">{detail}</span>
          )}
          <time
            dateTime={notification.created_at}
            className="mt-0.5 block text-xs text-kumo-subtle"
          >
            {relativeTime(notification.created_at)}
          </time>
        </span>
        <span className="flex h-lh w-2 shrink-0 items-center">
          {!notification.is_read && (
            <span className="size-2 rounded-full bg-kumo-brand" />
          )}
        </span>
      </button>
    </li>
  )
}

/** Mounted only while the menu is open, so a closed menu loads no list. */
function NotificationList({ onClose }: { onClose: () => void }) {
  const t = useTranslations("dashboard.notifications")
  const tCommon = useTranslations("common")
  const tKumo = useTranslations("kumo.common")
  const openNotification = useOpenNotification()
  const { data: installedApps } = useInstalledApps()
  const {
    data,
    isLoading,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    fetchNextPage
  } = useInfiniteNotifications()
  const notifications = flattenNotifications(data)

  // Older notifications load when the end of the list comes into view, but not
  // during a refetch: loading more would cancel it, and a notification that
  // had just arrived would be missing. A failed load isn't tried again until
  // the menu is next opened.
  const endRef = useRef<HTMLLIElement>(null)
  const canLoadMore = hasNextPage && !isFetching && !isFetchNextPageError
  useEffect(() => {
    const end = endRef.current
    if (!end || !canLoadMore) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage()
    })
    observer.observe(end)
    return () => observer.disconnect()
  }, [canLoadMore, fetchNextPage])

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader aria-label={tKumo("loading")} />
      </div>
    )
  }
  if (!data) {
    return (
      <p className="px-4 py-3 text-kumo-danger">
        {tCommon("errors.loadNotificationsFailed")}
      </p>
    )
  }
  if (notifications.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 px-4 py-10 text-kumo-subtle">
        <CheckIcon aria-hidden="true" size={16} />
        {t("no_notifications")}
      </div>
    )
  }

  const appsById = new Map(installedApps?.map((app) => [app.id, app]))

  return (
    <ul className="min-h-0 divide-y divide-kumo-hairline overflow-y-auto overscroll-contain sm:max-h-110">
      {notifications.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          app={
            notification.type === "instance"
              ? appsById.get(notification.relid)
              : undefined
          }
          onOpen={() => {
            openNotification(notification)
            if (notificationRoute(notification)) onClose()
          }}
        />
      ))}
      <li
        ref={endRef}
        className="flex justify-center px-4 py-3.5 text-xs text-kumo-subtle"
      >
        {isFetchNextPageError ? (
          tCommon("errors.loadNotificationsFailed")
        ) : hasNextPage ? (
          <Loader size="sm" aria-label={tKumo("loading")} />
        ) : (
          t("all_caught_up")
        )}
      </li>
    </ul>
  )
}

/**
 * The top bar's bell: how many notifications are unread, and a menu with all
 * of them. WsEventBridge keeps both up to date.
 */
export function NotificationsMenu() {
  const t = useTranslations("dashboard.notifications")
  const [open, setOpen] = useState(false)
  const { data: unread } = useUnreadCount()
  const markAllRead = useMarkAllRead()
  const unreadCount = unread?.count ?? 0
  const title = t("dropdown_title")

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <Button
            variant="ghost"
            shape="square"
            aria-label={unreadCount > 0 ? `${title} (${unreadCount})` : title}
            className="relative"
          >
            <BellIcon />
            {unreadCount > 0 && (
              <span className="absolute -end-1 -top-1 min-w-4 rounded-full bg-kumo-brand px-1 text-center text-xs/4 text-white tabular-nums ring-2 ring-kumo-canvas">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        }
      />
      <Popover.Portal>
        <Popover.Positioner align="end" className="z-20">
          <Popover.Popup className="max-h-(--available-height) w-95 max-w-(--available-width) overflow-hidden p-0 text-base">
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-kumo-line ps-4 pe-2">
              <Popover.Title className="font-semibold">
                {title}
              </Popover.Title>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={ChecksIcon}
                  disabled={markAllRead.isPending}
                  onClick={() => markAllRead.mutate()}
                  className="text-base text-kumo-subtle hover:text-kumo-default"
                >
                  {t("mark_all_read")}
                </Button>
              )}
            </div>
            <NotificationList onClose={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
