"use client"

import { useTranslations } from "next-intl"
import {
  BookOpenIcon,
  HardDrivesIcon,
  HouseIcon,
  LifebuoyIcon,
  PlusCircleIcon,
  PulseIcon,
  StorefrontIcon,
  UserCircleIcon,
  type Icon
} from "@phosphor-icons/react"
import { isConnectedAppsEnabled } from "./account/use-connected-apps-enabled"
import { isDedicatedIpv4Enabled } from "./dedicated-ipv4/use-dedicated-ipv4-enabled"
import { kumoRoutes } from "./kumo-routes"
import { BILLING_BASE_URL } from "./shared"

export interface NavLink {
  label: string
  href: string
  external?: boolean
}

export type NavItem = NavLink & { icon: Icon }

/** A parent that opens inline to show its pages, as in Cloudflare's sidebar. */
export interface NavSection {
  label: string
  icon: Icon
  children: NavLink[]
}

interface NavGroup {
  label?: string
  items: (NavItem | NavSection)[]
}

export function isSection(item: NavItem | NavSection): item is NavSection {
  return "children" in item
}

/** The dashboard's pages, as the sidebar and the quick search list them. */
export function useDashboardNav(isAdmin: boolean): NavGroup[] {
  const t = useTranslations("dashboard.sidebar")
  const tShell = useTranslations("kumo.shell")

  return [
    {
      items: [
        { label: t("dashboard"), href: kumoRoutes.home, icon: HouseIcon },
        {
          label: t("appstore"),
          href: kumoRoutes.appStore,
          icon: StorefrontIcon
        }
      ]
    },
    {
      label: tShell("manage"),
      items: [
        {
          label: t("appboxes"),
          icon: HardDrivesIcon,
          children: [
            { label: t("appboxes"), href: kumoRoutes.appboxes },
            { label: t("installed_apps"), href: kumoRoutes.installedApps },
            { label: t("domains"), href: kumoRoutes.domains },
            ...(isDedicatedIpv4Enabled(isAdmin)
              ? [{ label: t("dedicated_ipv4"), href: kumoRoutes.dedicatedIpv4 }]
              : [])
          ]
        },
        {
          label: t("account"),
          icon: UserCircleIcon,
          children: [
            { label: t("profile"), href: kumoRoutes.profile },
            { label: t("two_factor"), href: kumoRoutes.twoFactor },
            { label: t("api_keys"), href: kumoRoutes.apiKeys },
            ...(isConnectedAppsEnabled(isAdmin)
              ? [{ label: t("connected_apps"), href: kumoRoutes.connectedApps }]
              : []),
            { label: t("abuse_reports"), href: kumoRoutes.abuseReports }
          ]
        },
        { label: t("add_appbox"), href: "/", icon: PlusCircleIcon }
      ]
    },
    {
      label: tShell("help"),
      items: [
        {
          label: t("service_status"),
          href: "https://status.appbox.co/",
          icon: PulseIcon,
          external: true
        },
        {
          label: t("support_billing"),
          href: `${BILLING_BASE_URL}/`,
          icon: LifebuoyIcon,
          external: true
        },
        {
          label: t("knowledgebase"),
          href: `${BILLING_BASE_URL}/index.php?rp=/knowledgebase`,
          icon: BookOpenIcon,
          external: true
        }
      ]
    }
  ]
}
