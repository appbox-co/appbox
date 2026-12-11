"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

/**
 * A page's open tab, kept in the URL as `?tab=`, so a pasted or reloaded
 * address opens the same tab. The default tab leaves the parameter out, and
 * switching tabs replaces the history entry rather than adding one. Other
 * parameters, such as the breadcrumbs' `from`, are kept.
 *
 * The value is whatever the URL says: the page falls back to its default
 * when that tab doesn't exist or isn't available yet.
 */
export function useTabParam(defaultTab: string) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const tab = searchParams.get("tab") ?? defaultTab

  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams)
    if (next === defaultTab) params.delete("tab")
    else params.set("tab", next)
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  return [tab, setTab] as const
}
