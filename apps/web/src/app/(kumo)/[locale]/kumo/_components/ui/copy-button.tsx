"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@cloudflare/kumo"
import { CheckIcon, CopyIcon, LinkSimpleIcon } from "@phosphor-icons/react"

/** How long "Copied" shows before the button reads as before. */
const COPIED_MS = 1600

/**
 * Copies the page's address, or with `markdown`, that text: a docs page's
 * source, for pasting into an AI assistant or an issue.
 */
export function CopyButton({ markdown }: { markdown?: string }) {
  const t = useTranslations("kumo.ui")
  const tCommon = useTranslations("kumo.common")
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
      icon={
        copied ? CheckIcon : markdown === undefined ? LinkSimpleIcon : CopyIcon
      }
      onClick={async () => {
        await navigator.clipboard.writeText(
          markdown ?? window.location.href.split("#")[0]
        )
        setCopied(true)
      }}
    >
      {copied
        ? tCommon("copied")
        : markdown === undefined
          ? t("copyLink")
          : t("copyMarkdown")}
    </Button>
  )
}
