"use client"

import { useEffect } from "react"

/**
 * Makes Back work after a plain link to a section, such as `#plans-section`.
 * The browser adds that history entry without Next.js's state, and Next.js
 * ignores Back and Forward to an entry without it. The router writes it when
 * replaceState() is given a URL, so that argument has to stay.
 */
export function useSectionHistory() {
  useEffect(() => {
    const addState = () => {
      if (window.history.state === null) {
        window.history.replaceState(null, "", window.location.href)
      }
    }
    window.addEventListener("hashchange", addState)
    return () => window.removeEventListener("hashchange", addState)
  }, [])
}
