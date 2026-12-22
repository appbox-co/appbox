"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"

/** Choose a subdomain of a custom base domain or the base domain itself. */
export function HostModeToggle({
  rootDomain,
  domain,
  onChange
}: {
  rootDomain: boolean
  domain: string
  onChange: (rootDomain: boolean) => void
}) {
  const t = useTranslations("appstore")
  return (
    <div className="flex max-w-full rounded-md border p-0.5 gap-0.5 bg-muted/50 w-fit">
      {([false, true] as const).map((root) => (
        <button
          key={String(root)}
          type="button"
          onClick={() => onChange(root)}
          className={cn(
            "truncate rounded px-3 py-1 text-sm font-medium transition-all",
            rootDomain === root
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {root
            ? t("install.domain.hostModeRoot", { domain })
            : t("install.domain.hostModeSubdomain")}
        </button>
      ))}
    </div>
  )
}
