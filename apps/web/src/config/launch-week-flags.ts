// Launch Week feature gates (toggle through Git).
export const launchWeekFlags = {
  day_1: true,
  day_2: true,
  day_3: true,
  day_4: true,
  day_5: true
} as const

type FlagKey = keyof typeof launchWeekFlags

export function isLaunchWeekEnabled(flag: FlagKey, isAdmin = false): boolean {
  return isAdmin || launchWeekFlags[flag]
}

// The next Launch Week. Admins see these features before launch; docs pages
// with a matching `launch` frontmatter field stay out of the build until the
// day's flag is on (unless LAUNCH_PREVIEW=1).
export const nextLaunchWeekFlags = {
  // Backups and restore on the Appbox page. cylo-api has its own switch
  // (LaunchWeek::APPBOX_BACKUPS_ENABLED); turn both on together.
  appbox_backups: true,
  day_1: false,
  // Base domains and redirects, launching on day 4. cylo-api has its own
  // switches (LaunchWeek::ROOT_DOMAINS_ENABLED, REDIRECTS_ENABLED and
  // WEB_APP_MULTI_DOMAINS_ENABLED); turn those on first and off last.
  day_2: true,
  // The Backups docs page. Turn it on with appbox_backups.
  day_3: true,
  // Dedicated IPv4 and the Coolify VPS docs page. The two days were swapped:
  // this launches on day 2, and day_2 (base domains) on day 4. Three switches
  // come first: cylo-api's LaunchWeek::DEDICATED_IPV4_ENABLED, the
  // WHMCS addon, and the catalogue migrations that make Coolify VPS public.
  day_4: true,
  day_5: false
} as const

export type NextLaunchWeekFlag = keyof typeof nextLaunchWeekFlags

export function isNextLaunchWeekEnabled(
  flag: NextLaunchWeekFlag,
  isAdmin = false
): boolean {
  return isAdmin || nextLaunchWeekFlags[flag]
}
