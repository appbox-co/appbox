/**
 * The page a link to an installed app was followed from. The link adds it to
 * the URL as `?from=`, and the app's page shows that page in its breadcrumbs,
 * so the trail follows the way the user came: an app opened from its
 * Appbox's page sits under that Appbox, not under Installed apps.
 *
 * Only the app page reads it. The pages it names keep fixed breadcrumbs, so
 * the app page can always repeat their trail.
 */
export type CrumbSource =
  "home" | "appboxes" | "appbox" | "domains" | "dedicated-ipv4" | "appstore-app"

/** `href`, marked as followed from `from`. Without `from` it is unchanged. */
export function crumbHref(href: string, from?: CrumbSource): string {
  return from ? `${href}?from=${from}` : href
}
