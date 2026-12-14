"use client"

import { useSyncExternalStore } from "react"

// The address as character codes. It is put together in the browser after
// hydration, so it is never text in the server HTML, the RSC payload or the
// JS bundles, where address harvesters look. Don't pass it in as a prop.
const CODES = [105, 110, 102, 111, 64, 97, 112, 112, 98, 111, 120, 46, 99, 111]

const subscribeNoop = () => () => {}

/** Our info address as a mailto link. Renders nothing until hydrated. */
export function InfoEmail({ className }: { className?: string }) {
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  )
  if (!hydrated) return null

  const address = String.fromCharCode(...CODES)
  return (
    <a href={`mailto:${address}`} className={className}>
      {address}
    </a>
  )
}
