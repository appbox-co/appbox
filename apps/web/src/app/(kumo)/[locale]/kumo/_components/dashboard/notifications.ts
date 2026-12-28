import {
  DatabaseIcon,
  HardDrivesIcon,
  InfoIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  UserCircleIcon,
  WarningCircleIcon,
  WarningIcon,
  type Icon
} from "@phosphor-icons/react"
import type { Notification } from "@/api/notifications/notifications"
import { kumoRoutes } from "../kumo-routes"

const NOTIFICATION_ICONS: Record<string, { icon: Icon; className: string }> = {
  warning: { icon: WarningIcon, className: "text-kumo-warning" },
  quota: { icon: WarningIcon, className: "text-kumo-warning" },
  error: { icon: WarningCircleIcon, className: "text-kumo-danger" },
  critical: { icon: WarningCircleIcon, className: "text-kumo-danger" },
  server: { icon: HardDrivesIcon, className: "text-kumo-info" },
  storage: { icon: DatabaseIcon, className: "text-kumo-info" }
}

const DEFAULT_NOTIFICATION_ICON = {
  icon: InfoIcon,
  className: "text-kumo-subtle"
}

export function notificationIcon(type: string) {
  return NOTIFICATION_ICONS[type] ?? DEFAULT_NOTIFICATION_ICON
}

// The toast for a new notification has its own colours, in
// `notificationToastVariant`: those also mark progress, such as an install
// starting, which is no longer news in a list.

/** Actions that say something failed. */
const FAILED_ACTIONS = new Set([
  "install_failed",
  "error",
  "newfailure",
  "newalert"
])

/** Actions that say something needs attention. */
const WARNING_ACTIONS = new Set([
  "userdecreasingquota",
  "userlowquota",
  "adminlowquota",
  "brokenmount",
  "heavydiskio",
  "throttled",
  "warning"
])

/** What each notification is about, by the types the API sends. */
const SUBJECT_ICONS: Record<string, Icon> = {
  instance: PackageIcon,
  cylo: HardDrivesIcon,
  throttled: HardDrivesIcon,
  throttledcylo: HardDrivesIcon,
  user: UserCircleIcon,
  invoice: ReceiptIcon,
  abuse: ShieldCheckIcon
}

/** The notifications menu's icon: the problem, if it reports one, or its subject. */
export function notificationMenuIcon({ type, action }: Notification): {
  icon: Icon
  /** A filled icon in the problem's colour; unset for the rest. */
  alertClassName?: string
} {
  if (FAILED_ACTIONS.has(action)) {
    return { icon: WarningCircleIcon, alertClassName: "text-kumo-danger" }
  }
  if (WARNING_ACTIONS.has(action)) {
    return { icon: WarningIcon, alertClassName: "text-kumo-warning" }
  }
  return { icon: SUBJECT_ICONS[type] ?? InfoIcon }
}

const ABUSE_REPORT_ACTIONS = new Set([
  "abuse_unresolvable",
  "abuse_reply_admin",
  "abuse_user_new",
  "abuse_user_closed",
  "abuse_reply_user"
])

/** The Kumo page a notification opens, as the older design's notification menu maps them. */
export function notificationRoute({
  type,
  action,
  relid
}: Notification): string | null {
  if (type === "instance") return kumoRoutes.installedApp(relid)
  if (type === "cylo" || type === "throttled" || type === "throttledcylo") {
    return kumoRoutes.appbox(relid)
  }
  if (type === "abuse" && ABUSE_REPORT_ACTIONS.has(action)) {
    return kumoRoutes.abuseReport(relid)
  }
  if (type === "hwfailure") return kumoRoutes.appboxes
  if (type === "criticalalert") return kumoRoutes.home
  return null
}
