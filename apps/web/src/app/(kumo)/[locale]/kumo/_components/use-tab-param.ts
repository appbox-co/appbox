"use client"

import { useSearchParams } from "next/navigation"

/**
 * A page's open tab, kept in the URL as `?tab=`, so a pasted or reloaded
 * address opens the same tab. The default tab leaves the parameter out, and
 * switching tabs replaces the history entry rather than adding one. Other
 * parameters, such as the breadcrumbs' `from`, are kept.
 *
 * The switch goes through the History API, which Next keeps in step with
 * `useSearchParams`, so it is instant: `router.replace` would fetch the page
 * from the server on every click.
 *
 * The value is whatever the URL says: the page falls back to its default
 * when that tab doesn't exist.
 */
export function useTabParam(defaultTab: string) {
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") ?? defaultTab

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams)
    if (next === defaultTab) params.delete("tab")
    else params.set("tab", next)
    const query = params.toString()
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname
    )
  }

  return [tab, setTab] as const
}
