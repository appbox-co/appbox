"use client"

import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { ClosingBand } from "../site/closing-band"

const COPY = {
  heading: "Get your Appbox.",
  text: "Pick a plan and install your first app.",
  seePlans: "See plans",
  browseApps: "Browse apps"
} as const

/** The closing band under a post. A client component, as its icons are. */
export function PostClosingBand({ icons }: { icons: Record<string, string> }) {
  return (
    <ClosingBand
      icons={icons}
      heading={COPY.heading}
      text={COPY.text}
      actions={
        <>
          <Link className="ks-btn-white" href={kumoRoutes.plans}>
            {COPY.seePlans}
          </Link>
          <Link className="ks-btn-clear" href={kumoRoutes.apps}>
            {COPY.browseApps}
          </Link>
        </>
      }
    />
  )
}
