/** Set by proxy.ts on every page request: the path and query that were asked for. */
export const REQUESTED_PATH_HEADER = "x-appbox-requested-path"

/** The sign-in page's query, so that signing in returns to `path`. */
export function returnTo(path: string | null) {
  return path ? `?${new URLSearchParams({ redirect: path })}` : ""
}
