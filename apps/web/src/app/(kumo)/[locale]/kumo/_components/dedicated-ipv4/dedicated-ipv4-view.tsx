"use client"

import { useTranslations } from "next-intl"
import { Link as KumoLink } from "@cloudflare/kumo"
import { isNextLaunchWeekEnabled } from "@/config/launch-week-flags"
import { kumoRoutes } from "../kumo-routes"
import { Panel } from "../ui/panel"
import { BuyAddressLink, DedicatedIpv4Section } from "./dedicated-ipv4-section"

const DOCS_URL = kumoRoutes.doc("platform/dedicated-ipv4")

const HOW_IT_WORKS = [
  { titleKey: "howAllTitle", textKey: "howAll" },
  { titleKey: "oneApp", textKey: "howOne" },
  { titleKey: "howOutboundTitle", textKey: "howOutbound" },
  { titleKey: "howPriceTitle", textKey: "howPrice" }
] as const

/** Every dedicated IPv4 address the customer owns, and how they work. */
export function DedicatedIpv4View() {
  const t = useTranslations("kumo.ipv4")
  // The guide is only built once day 4 is on, even for admins.
  const guideLive = isNextLaunchWeekEnabled("day_4")

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 gap-1.5">
          <h1 className="min-w-0 text-2xl font-semibold">{t("title")}</h1>
          <p className="text-kumo-subtle">{t("pageDescription")}</p>
        </div>
        <BuyAddressLink />
      </header>

      <DedicatedIpv4Section scope={{ kind: "account" }} />

      <Panel
        title={t("howTitle")}
        action={
          guideLive && <KumoLink href={DOCS_URL}>{t("readGuide")}</KumoLink>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {HOW_IT_WORKS.map((point) => (
            <div key={point.titleKey} className="grid content-start gap-1.5">
              <h3 className="font-medium">{t(point.titleKey)}</h3>
              <p className="text-kumo-subtle">{t(point.textKey)}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  )
}
