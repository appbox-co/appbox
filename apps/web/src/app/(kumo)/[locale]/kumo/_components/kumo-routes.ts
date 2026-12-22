/** The paths of the Kumo pages. proxy.ts serves them; the files are in (app), (auth) and (site). */
export const kumoRoutes = {
  home: "/dashboard",
  appStore: "/appstore",
  appStoreApp: (id: number | string) => `/appstore/app/${id}`,
  /** The public catalogue, and one app's public page, named as on the older site. */
  apps: "/apps",
  app: (name: string) => `/apps/${encodeURIComponent(name)}`,
  /** The alternatives pages: an index, and one page per service they replace. */
  alternatives: "/alternativesto",
  alternative: (slug: string) => `/alternativesto/${encodeURIComponent(slug)}`,
  /** The blog: every post, and one post by its slug without the language. */
  blog: "/blog",
  blogPost: (slug: string) => `/blog/${encodeURIComponent(slug)}`,
  /** The docs: the overview, and a page by its path ("platform/app-boost"). */
  docs: "/docs",
  doc: (path: string) =>
    `/docs/${path.split("/").map(encodeURIComponent).join("/")}`,
  /** The policies: the overview, and one policy by its slug. */
  policies: "/policies",
  policy: (slug: string) => `/policies/${encodeURIComponent(slug)}`,
  reddit: "/reddit",
  plans: "/#plans-section",
  installedApps: "/appboxmanager/installedapps",
  installedApp: (id: number | string) => `/appboxmanager/installedapps/${id}`,
  appboxes: "/appboxmanager/appboxes",
  appbox: (id: number | string) => `/appboxmanager/appboxes/${id}`,
  domains: "/appboxmanager/domains",
  dedicatedIpv4: "/appboxmanager/dedicated-ipv4",
  profile: "/account/profile",
  twoFactor: "/account/2fa-setup",
  apiKeys: "/account/api-keys",
  connectedApps: "/account/connected-apps",
  abuseReports: "/account/abuse",
  abuseReport: (id: number | string) => `/account/abuse/${id}`,
  signIn: "/login",
  forgotPassword: "/forgot",
  resetEmailSent: "/forgot/emailsent",
  resetPassword: (token: string) => `/forgot/verify/${token}`
}
