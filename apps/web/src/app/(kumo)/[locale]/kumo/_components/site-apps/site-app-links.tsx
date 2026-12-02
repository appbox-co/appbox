"use client"

import type { ReactNode } from "react"
import { AppHrefProvider, type CardApp } from "../appstore/app-store-cards"
import { kumoRoutes } from "../kumo-routes"

/** Cards here open the public app page. */
const publicHref = (app: CardApp) => kumoRoutes.app(app.display_name)

/** Points the App Store's cards inside it at the public app pages. */
export function SiteAppLinks({ children }: { children: ReactNode }) {
  return <AppHrefProvider value={publicHref}>{children}</AppHrefProvider>
}
