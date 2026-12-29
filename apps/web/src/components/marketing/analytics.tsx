"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { usePageViewQuery } from "@/lib/page-view-query"

declare global {
  interface Window {
    gtag: (
      command: string,
      targetId: string,
      config?: Record<string, unknown>
    ) => void
  }
}

export function Analytics() {
  const pathname = usePathname()
  const query = usePageViewQuery()

  useEffect(() => {
    if (typeof window.gtag === "function") {
      const url = query ? `${pathname}?${query}` : pathname
      window.gtag("config", "GT-T53F3CT6", {
        page_path: url
      })
      console.log(`Page view tracked: ${url}`) // Optional: for debugging
    }
  }, [pathname, query])

  return null
}
