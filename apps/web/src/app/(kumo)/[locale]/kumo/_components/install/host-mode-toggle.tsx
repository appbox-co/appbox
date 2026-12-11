"use client"

import { useTranslations } from "next-intl"
import { Button } from "@cloudflare/kumo"

/** A subdomain of the base domain, or the base domain itself. */
export function HostModeToggle({
  rootDomain,
  domain,
  disabled,
  onChange
}: {
  rootDomain: boolean
  domain: string
  disabled?: boolean
  onChange: (rootDomain: boolean) => void
}) {
  const t = useTranslations("appstore")
  return (
    <div
      className="flex max-w-full flex-wrap gap-1.5"
      role="group"
      aria-label={t("install.domain.hostMode")}
    >
      {([false, true] as const).map((root) => (
        <Button
          key={String(root)}
          size="sm"
          variant={rootDomain === root ? "primary" : "secondary"}
          aria-pressed={rootDomain === root}
          className="max-w-full"
          disabled={disabled}
          onClick={() => onChange(root)}
        >
          <span className="truncate">
            {root
              ? t("install.domain.hostModeRoot", { domain })
              : t("install.domain.hostModeSubdomain")}
          </span>
        </Button>
      ))}
    </div>
  )
}
