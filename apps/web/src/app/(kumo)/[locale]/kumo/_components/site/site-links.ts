/* Where the public site's header and footer lead. */
import type { useTranslations } from "next-intl"
import {
  AppWindowIcon,
  ArrowsLeftRightIcon,
  BookOpenIcon,
  CodeIcon,
  GlobeIcon,
  HardDrivesIcon,
  LightningIcon,
  LinuxLogoIcon,
  NewspaperIcon,
  PulseIcon,
  QuestionIcon,
  SnowflakeIcon,
  StackIcon,
  StorefrontIcon,
  WindowsLogoIcon,
  type Icon
} from "@phosphor-icons/react"
import { kumoRoutes } from "../kumo-routes"
import { BILLING_BASE_URL } from "../shared"

export interface MenuLink {
  icon: Icon
  title: string
  text: string
  href: string
}

export interface MenuGroup {
  title: string
  links: MenuLink[]
}

export interface SiteMenu {
  key: string
  label: string
  groups: MenuGroup[]
}

export const ACCOUNT_LINKS = {
  billing: BILLING_BASE_URL,
  controlPanel: kumoRoutes.home
} as const

type SiteCopy = ReturnType<typeof useTranslations<"kumo.site">>
type SharedCopy = ReturnType<typeof useTranslations<"site">>

export function siteMenus(
  appCount: number,
  t: SiteCopy,
  tSite: SharedCopy
): SiteMenu[] {
  return [
    {
      key: "products",
      label: t("menu.products"),
      groups: [
        {
          title: tSite("navigation.apps"),
          links: [
            {
              icon: StorefrontIcon,
              title: "App Store",
              text: t("menu.appStoreText", { count: appCount }),
              href: kumoRoutes.apps
            },
            {
              icon: LightningIcon,
              title: "App Boost",
              text: t("menu.appBoostText"),
              href: kumoRoutes.doc("platform/app-boost")
            },
            {
              icon: SnowflakeIcon,
              title: "App Freeze",
              text: t("menu.appFreezeText"),
              href: kumoRoutes.doc("platform/app-freeze")
            }
          ]
        },
        {
          title: t("menu.servers"),
          links: [
            {
              icon: LinuxLogoIcon,
              title: "Linux VPS",
              text: t("menu.linuxVpsText"),
              href: `${kumoRoutes.apps}?category=VPS`
            },
            {
              icon: WindowsLogoIcon,
              title: "Windows VPS",
              text: t("menu.windowsVpsText"),
              href: kumoRoutes.app("Windows 11 Pro VPS")
            }
          ]
        },
        {
          title: t("menu.developers"),
          links: [
            {
              icon: GlobeIcon,
              title: t("menu.customDomains"),
              text: t("menu.customDomainsText"),
              href: kumoRoutes.doc("platform/custom-domains")
            },
            {
              icon: CodeIcon,
              title: t("menu.developerApi"),
              text: t("menu.developerApiText"),
              href: kumoRoutes.doc("developer-api")
            }
          ]
        }
      ]
    },
    {
      key: "resources",
      label: tSite("navigation.resources"),
      groups: [
        {
          title: t("menu.learn"),
          links: [
            {
              icon: BookOpenIcon,
              title: tSite("navigation.documentation"),
              text: tSite("navigation.read_docs"),
              href: kumoRoutes.docs
            },
            {
              icon: NewspaperIcon,
              title: tSite("navigation.blog"),
              text: tSite("navigation.latest_articles"),
              href: kumoRoutes.blog
            },
            {
              icon: StackIcon,
              title: tSite("navigation.features"),
              text: tSite("navigation.overview"),
              href: "/#features"
            },
            {
              icon: ArrowsLeftRightIcon,
              title: tSite("navigation.alternatives"),
              text: t("menu.alternativesText"),
              href: kumoRoutes.alternatives
            }
          ]
        },
        {
          title: t("menu.help"),
          links: [
            {
              icon: QuestionIcon,
              title: tSite("navigation.faq"),
              text: tSite("navigation.faq_description"),
              href: "/#faq"
            },
            {
              icon: PulseIcon,
              title: t("serviceStatus"),
              text: tSite("navigation.check_status"),
              href: "https://status.appbox.co"
            }
          ]
        }
      ]
    }
  ]
}

/** Plain links beside the two menus. */
export const siteLinks = (tSite: SharedCopy) => [
  { title: tSite("navigation.apps"), href: kumoRoutes.apps },
  { title: tSite("navigation.pricing"), href: kumoRoutes.plans }
]

/** The phone menu's last group. */
export const moreLinks = (t: SiteCopy, tSite: SharedCopy): MenuLink[] => [
  {
    icon: AppWindowIcon,
    title: tSite("navigation.apps"),
    text: t("menu.moreAppsText"),
    href: kumoRoutes.apps
  },
  {
    icon: HardDrivesIcon,
    title: tSite("navigation.pricing"),
    text: t("menu.morePricingText"),
    href: kumoRoutes.plans
  }
]
