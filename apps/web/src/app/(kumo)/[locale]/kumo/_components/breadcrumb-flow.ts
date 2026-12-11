import { kumoRoutes } from "./kumo-routes"

/**
 * The page a link was followed from. A link adds it to the URL as `?from=`,
 * and the page it opens puts that page in its breadcrumbs, so the trail
 * follows the way the user came: an app opened from its Appbox's page sits
 * under that Appbox, and one opened from Installed apps sits under that list.
 */
export type CrumbSource =
  | "home"
  | "appboxes"
  | "appbox"
  | "domains"
  | "dedicated-ipv4"
  | "appstore-app"

export interface Crumb {
  label: string
  href: string
}

const COPY = {
  appboxes: "Appboxes",
  domains: "Custom domains",
  dedicatedIpv4: "Dedicated IPv4",
  appStore: "App Store"
} as const

/** `href`, marked as followed from `from`. Without `from` it is unchanged. */
export function crumbHref(href: string, from?: CrumbSource): string {
  return from ? `${href}?from=${from}` : href
}

/**
 * The crumbs between the home crumb and the current page, for a page opened
 * from `from`. `appbox` and `catalogueApp` name the Appbox and App Store app
 * the page belongs to; until they load, the trail stops above them. A page
 * opened any other way (quick search, a notification, a typed address) keeps
 * its `fallback`.
 */
export function crumbsFrom(
  from: string | undefined,
  fallback: Crumb[],
  owners: {
    appbox?: { id: number; name: string }
    catalogueApp?: { id: number; name: string }
  } = {}
): Crumb[] {
  const appboxes = { label: COPY.appboxes, href: kumoRoutes.appboxes }
  switch (from) {
    case "home":
      return []
    case "appboxes":
      return [appboxes]
    case "appbox":
      return owners.appbox
        ? [
            appboxes,
            {
              label: owners.appbox.name,
              href: kumoRoutes.appbox(owners.appbox.id)
            }
          ]
        : [appboxes]
    case "domains":
      return [{ label: COPY.domains, href: kumoRoutes.domains }]
    case "dedicated-ipv4":
      return [{ label: COPY.dedicatedIpv4, href: kumoRoutes.dedicatedIpv4 }]
    case "appstore-app": {
      const appStore = { label: COPY.appStore, href: kumoRoutes.appStore }
      return owners.catalogueApp
        ? [
            appStore,
            {
              label: owners.catalogueApp.name,
              href: kumoRoutes.appStoreApp(owners.catalogueApp.id)
            }
          ]
        : [appStore]
    }
    default:
      return fallback
  }
}
