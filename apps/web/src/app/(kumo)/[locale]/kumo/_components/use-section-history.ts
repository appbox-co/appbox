"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

/**
 * Makes Back work after a plain link to a section, such as `#plans-section`.
 * The browser adds that history entry without Next.js's state, and Next.js
 * ignores Back and Forward to an entry without it. The router writes it when
 * replaceState() is given a URL, so that argument has to stay.
 *
 * It listens for popstate, not hashchange: Firefox also clears the state when
 * the address already ends in the link's hash, and only popstate fires then.
 */
export function useSectionHistory() {
  const pathname = usePathname()

  useEffect(() => {
    const addState = () => {
      // On another path, the router would save the wrong page in the entry.
      if (
        window.history.state === null &&
        window.location.pathname === pathname
      ) {
        window.history.replaceState(null, "", window.location.href)
      }
    }
    window.addEventListener("popstate", addState)
    return () => window.removeEventListener("popstate", addState)
  }, [pathname])
}
