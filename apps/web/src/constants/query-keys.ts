export const queryKeys = {
  apps: {
    all: ["apps"] as const,
    detail: (id: number, versionId?: number) =>
      ["apps", id, "detail", versionId ?? "default"] as const,
    boostInfo: (id: number, cyloId: number, versionId?: number) =>
      ["apps", id, "boost-info", cyloId, versionId ?? "default"] as const,
    detailByName: (name: string) => ["apps", "name", name] as const,
    versions: (appId: number) => ["apps", appId, "versions"] as const,
    planRestrictions: (appId: number, categoryIds: readonly number[]) =>
      ["apps", appId, "plan-restrictions", categoryIds] as const,
    featured: ["apps", "featured"] as const,
    top: ["apps", "top"] as const,
    new: ["apps", "new"] as const,
    recentlyUpdated: ["apps", "recently-updated"] as const,
    search: (filters: Record<string, unknown>) =>
      ["apps", "search", filters] as const,
    categories: ["apps", "categories"] as const
  },
  cylos: {
    all: ["cylos"] as const,
    detail: (id: number) => ["cylos", id] as const,
    stats: (id: number) => ["cylos", id, "stats"] as const,
    quota: (id: number) => ["cylos", id, "quota"] as const,
    bandwidth: (id: number) => ["cylos", id, "bandwidth"] as const,
    summary: (userId: number) => ["cylos", "summary", userId] as const
  },
  installedApps: {
    all: ["installedApps"] as const,
    detail: (id: number) => ["installedApps", id] as const,
    byCylo: (cyloId: number) => ["installedApps", "cylo", cyloId] as const,
    containerStats: (id: number) => ["installedApps", id, "stats"] as const,
    ports: (id: number) => ["installedApps", id, "ports"] as const,
    vnc: (id: number) => ["installedApps", id, "vnc"] as const
  },
  notifications: {
    all: ["notifications"] as const,
    infinite: (limit: number) => ["notifications", "infinite", limit] as const,
    unread: ["notifications", "unread"] as const
  },
  backups: {
    byCylo: (cyloId: number) => ["backups", cyloId] as const,
    files: (cyloId: number, runId: string, path: string) =>
      ["backups", cyloId, "runs", runId, "files", path] as const,
    restores: (cyloId: number) => ["backups", cyloId, "restores"] as const,
    restore: (cyloId: number, restoreId: string) =>
      ["backups", cyloId, "restores", restoreId] as const
  },
  dedicatedIpv4: {
    all: ["dedicatedIpv4"] as const,
    mine: ["dedicatedIpv4", "mine"] as const
  },
  domains: {
    all: ["domains"] as const,
    byUser: (userId: number) => ["domains", "user", userId] as const,
    byCylo: (cyloId: number) => ["domains", "cylo", cyloId] as const,
    byInstance: (instanceId: number) =>
      ["domains", "instance", instanceId] as const,
    // Under byInstance, so invalidating that refreshes the redirects too.
    redirectsByInstance: (instanceId: number) =>
      ["domains", "instance", instanceId, "redirects"] as const
  },
  pinnedApps: {
    byCylo: (cyloId: number) => ["pinnedApps", "cylo", cyloId] as const
  },
  comments: {
    byAppPrefix: (appId: number) => ["comments", "app", appId] as const,
    byApp: (appId: number, sortOrder = "rating") =>
      ["comments", "app", appId, sortOrder] as const,
    byTypeResource: (type: string, relId: number) =>
      ["comments", "type", type, relId] as const,
    byTypePrefix: (type: string, relId: number, token?: string) =>
      ["comments", "type", type, relId, token ?? null] as const,
    byType: (
      type: string,
      relId: number,
      token?: string,
      sortOrder = "rating"
    ) => ["comments", "type", type, relId, token ?? null, sortOrder] as const
  },
  profile: {
    me: ["profile", "me"] as const
  },
  passkeys: {
    all: ["passkeys"] as const
  },
  apiKeys: {
    all: ["apiKeys"] as const,
    // Kept outside the "apiKeys" prefix so key mutations don't refetch it.
    scopeCatalog: ["apiKeyScopes"] as const
  },
  oauthGrants: {
    all: ["oauthGrants"] as const
  },
  abuseReports: {
    all: ["abuseReports"] as const,
    detail: (id: number) => ["abuseReports", id] as const
  },
  plans: {
    all: ["plans"] as const
  },
  blogPosts: {
    all: ["blogPosts"] as const,
    recent: (limit: number, locale: string) =>
      ["blogPosts", "recent", locale, limit] as const
  },
  blogKudos: {
    detail: (slug: string, token?: string) =>
      ["blogKudos", slug, token ?? null] as const
  },
  migration: {
    status: (cyloId: number) => ["migration", cyloId] as const
  },
  jobs: {
    detail: (jobId: number) => ["jobs", jobId] as const,
    byInstance: (instanceId: number) =>
      ["jobs", "instance", instanceId] as const
  },
  customButtons: {
    byInstance: (instanceId: number) => ["customButtons", instanceId] as const
  },
  customTables: {
    byInstance: (instanceId: number) =>
      ["customTables", "instance", instanceId] as const,
    rows: (instanceId: number, tableId: number) =>
      [
        "customTables",
        "instance",
        instanceId,
        "table",
        tableId,
        "rows"
      ] as const,
    mutations: (instanceId: number, tableId: number) =>
      [
        "customTables",
        "instance",
        instanceId,
        "table",
        tableId,
        "mutations"
      ] as const
  },
  files: {
    info: (cyloId: number, fileId: string) =>
      ["files", cyloId, "info", fileId] as const,
    children: (cyloId: number, dirId: string) =>
      ["files", cyloId, "children", dirId] as const
  }
} as const
