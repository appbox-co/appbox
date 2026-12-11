"use client"

import { useEffect, useState } from "react"
import { Button } from "@cloudflare/kumo"
import { CheckIcon, LinkSimpleIcon } from "@phosphor-icons/react"

const COPY = {
  copy: "Copy link",
  copied: "Copied"
} as const

/** How long "Copied" shows before the button reads "Copy link" again. */
const COPIED_MS = 1600

/** Copies the address of the page it's on. */
export function CopyLinkButton() {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <Button
      variant="secondary"
      size="sm"
      icon={copied ? CheckIcon : LinkSimpleIcon}
      onClick={async () => {
        await navigator.clipboard.writeText(window.location.href.split("#")[0])
        setCopied(true)
      }}
    >
      {copied ? COPY.copied : COPY.copy}
    </Button>
  )
}
