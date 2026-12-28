"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { QuickSearchProvider } from "../quick-search"
import { useSearchGroups } from "../search-groups"
import { SiteHeader } from "./site-header"
import type { SiteSearchData } from "./site-search"
import { useVisitorAccount } from "./use-visitor-account"

/**
 * The public pages' frame: the header, the ⌘K search, and the dashed column
 * every section sits in.
 */
export function SiteShell({
  search,
  footer,
  children
}: {
  search: SiteSearchData
  footer: ReactNode
  children: ReactNode
}) {
  const t = useTranslations("kumo.site")
  const tShell = useTranslations("kumo.shell")
  const { account, load } = useVisitorAccount()
  const groups = useSearchGroups(search, account)

  return (
    <QuickSearchProvider
      groups={groups}
      placeholder={(account ? tShell : t)("searchPlaceholder")}
      onOpen={load}
    >
      <div className="ks-page">
        <div className="ks-frame">
          <SiteHeader appCount={search.apps.length} />
          <main>{children}</main>
          {footer}
        </div>
      </div>
    </QuickSearchProvider>
  )
}
