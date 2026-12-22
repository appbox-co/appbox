"use client"

import { usePathname } from "@/i18n/routing"

/**
 * The page's public path, without the language. A page rendered ahead of time
 * only knows the path it's filed under, `/kumo/docs` for `/docs`, so that
 * prefix goes: the server and the browser must agree on what they render.
 */
export function usePublicPathname() {
  return usePathname().replace(/^\/kumo(?=\/|$)/, "") || "/"
}
