"use client"

import { useEffect } from "react"
import { usePathname, useSearchParams } from "next/navigation"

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
  // A string, because Next.js makes a new object when only the hash changes.
  const query = useSearchParams().toString()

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
