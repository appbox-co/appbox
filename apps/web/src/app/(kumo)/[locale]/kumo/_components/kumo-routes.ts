import { kumoAccess } from "@/config/kumo-access"

/** Paths of the pages already ported to Kumo, so links stay inside the prototype. */
export const kumoRoutes = {
  home: "/kumo/dashboard",
  appStore: "/kumo/appstore",
  appStoreApp: (id: number | string) => `/kumo/appstore/app/${id}`,
  /** The public catalogue, and one app's public page, named as on the current site. */
  apps: "/kumo/apps",
  app: (name: string) => `/kumo/apps/${encodeURIComponent(name)}`,
  /** The alternatives pages: an index, and one page per service they replace. */
  alternatives: "/kumo/alternativesto",
  alternative: (slug: string) =>
    `/kumo/alternativesto/${encodeURIComponent(slug)}`,
  /** The blog: every post, and one post by its slug without the language. */
  blog: "/kumo/blog",
  blogPost: (slug: string) => `/kumo/blog/${encodeURIComponent(slug)}`,
  /** The docs: the overview, and a page by its path ("platform/app-boost"). */
  docs: "/kumo/docs",
  doc: (path: string) =>
    `/kumo/docs/${path.split("/").map(encodeURIComponent).join("/")}`,
  /** The policies: the overview, and one policy by its slug. */
  policies: "/kumo/policies",
  policy: (slug: string) => `/kumo/policies/${encodeURIComponent(slug)}`,
  plans: "/kumo#plans",
  installedApps: "/kumo/installedapps",
  installedApp: (id: number | string) => `/kumo/installedapps/${id}`,
  appboxes: "/kumo/appboxes",
  appbox: (id: number | string) => `/kumo/appboxes/${id}`,
  domains: "/kumo/domains",
  dedicatedIpv4: "/kumo/dedicated-ipv4",
  profile: "/kumo/account/profile",
  twoFactor: "/kumo/account/2fa-setup",
  apiKeys: "/kumo/account/api-keys",
  connectedApps: "/kumo/account/connected-apps",
  abuseReports: "/kumo/account/abuse",
  abuseReport: (id: number | string) => `/kumo/account/abuse/${id}`,
  // While Kumo is for admins only, its own sign-in page is closed to the
  // signed-out, so signing in and out goes through the current design's.
  signIn: kumoAccess === "admins" ? "/login" : "/kumo/login",
  forgotPassword: "/kumo/forgot",
  resetEmailSent: "/kumo/forgot/emailsent",
  resetPassword: (token: string) => `/kumo/forgot/verify/${token}`
}
