"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, cn, LayerCard, LinkButton, Tabs } from "@cloudflare/kumo"
import { CaretRightIcon } from "@phosphor-icons/react"
import type { PlansData } from "@/components/ui/plans"
import { Link } from "@/i18n/routing"
import { trackBeginCheckout } from "@/lib/posthog"
import { kumoRoutes } from "../kumo-routes"
import { BILLING_BASE_URL } from "../shared"
import { DEDICATED_IPV4_PRICE, spaced } from "./catalogue"

type Group = PlansData["data"][number]
type Plan = Group["plans"][number]
type Cycle = "monthly" | "quarterly" | "semiannually" | "annually"

const CYCLES: Cycle[] = ["monthly", "quarterly", "semiannually", "annually"]

/** The line under the price, by cycle. */
const BILLED_KEYS = {
  monthly: "billedMonthly",
  quarterly: "billedQuarterly",
  semiannually: "billedSemiannually",
  annually: "billedAnnually"
} as const

/** The smallest shared plan that runs Windows VPS; dedicated plans all do. */
const WINDOWS_TIER = 18000

/** The older page's rule, copied from components/ui/plans.tsx. */
function supportsWindowsVps(plan: Plan, group: Group) {
  const descriptor =
    `${group.slug} ${group.title} ${group.short_title}`.toLowerCase()
  if (descriptor.includes("dedicated")) return true
  const tier = `${plan.short_title} ${plan.title}`.match(/NG[-\s]?(\d+)/i)
  return tier !== null && Number.parseInt(tier[1], 10) >= WINDOWS_TIER
}

/** Changes to a plan's order link, for a page that counts its own orders. */
export interface OrderLinks {
  /** The link shown on the card, from the plan's link to billing. */
  buildUrl: (billingUrl: string, cycle: Cycle) => string
  /**
   * Called once on each click, for the link to follow. It may depend on cookie
   * consent, and may record the order.
   */
  prepareUrl: (url: string) => string
}

function withAffiliate(url: string, affiliateId?: string) {
  if (!affiliateId) return url
  const target = new URL(url)
  target.searchParams.set("aff", affiliateId)
  return target.toString()
}

function Spec({
  label,
  children
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-kumo-subtle">{label}</dt>
      <dd className="min-w-0 text-end font-medium tabular-nums">{children}</dd>
    </div>
  )
}

function PlanCard({
  plan,
  group,
  cycle,
  affiliateId,
  boostEnabled,
  showTraffic,
  orderLinks
}: {
  plan: Plan
  group: Group
  cycle: Cycle
  affiliateId?: string
  boostEnabled: boolean
  showTraffic: boolean
  orderLinks?: OrderLinks
}) {
  const t = useTranslations("kumo.home")
  const tPlans = useTranslations("plans")
  const tIpv4 = useTranslations("kumo.ipv4")
  const tBackups = useTranslations("appboxmanager.backups")
  const price = plan.pricing.EUR[cycle]
  const promotion =
    plan.promotion?.active && plan.promotion.applies_to.includes(cycle)
      ? plan.promotion
      : undefined
  const promoPrice = promotion?.promotional_pricing.EUR[cycle]
  const promoMonths = promotion?.duration_months ?? 1
  const available = plan.available !== false
  const billingUrl = withAffiliate(
    available
      ? `${BILLING_BASE_URL}/order.php?spage=product&a=add&pid=${plan.product_id}&billingcycle=${cycle}${
          promotion?.auto_apply && promotion.promo_code
            ? `&promocode=${promotion.promo_code}`
            : ""
        }`
      : `${BILLING_BASE_URL}/contact.php`,
    affiliateId
  )
  const orderUrl =
    available && orderLinks
      ? orderLinks.buildUrl(billingUrl, cycle)
      : billingUrl
  const excluded = Object.values(plan.excluded_app_categories ?? {})

  return (
    <LayerCard className={cn("ks-plan", plan.recommended && "ks-popular")}>
      <LayerCard.Secondary className="justify-between">
        <span className="font-mono font-semibold text-kumo-default">
          {plan.short_title}
        </span>
        {plan.recommended ? (
          <Badge variant="primary">{t("mostPopular")}</Badge>
        ) : promotion ? (
          <Badge variant="success">
            {t("savePercent", { percent: promotion.discount_percentage })}
          </Badge>
        ) : null}
      </LayerCard.Secondary>
      <LayerCard.Primary className="gap-3 px-5 py-4">
        <div className="grid gap-0.5">
          {promoPrice ? (
            <>
              <strong className="text-[26px] leading-tight font-semibold tabular-nums">
                {t.rich("promoPrice", {
                  price: promoPrice.discounted_per_month,
                  count: promoMonths,
                  small: (chunks) => (
                    <small className="text-base font-normal text-kumo-subtle">
                      {chunks}
                    </small>
                  )
                })}
              </strong>
              <span className="text-sm text-kumo-subtle">
                {t("thenPrice", { price: price.per_month })}
              </span>
            </>
          ) : (
            <>
              <strong className="text-[26px] leading-tight font-semibold tabular-nums">
                {t.rich("monthlyPrice", {
                  price: price.per_month,
                  small: (chunks) => (
                    <small className="text-base font-normal text-kumo-subtle">
                      {chunks}
                    </small>
                  )
                })}
              </strong>
              <span className="text-sm text-kumo-subtle">
                {t(BILLED_KEYS[cycle], { amount: price.billed })}
              </span>
            </>
          )}
        </div>
        <dl className="-my-1 divide-y divide-kumo-hairline">
          <Spec label={tPlans("card.storage")}>
            {spaced(plan.storage_capacity)} {plan.storage_type}
          </Spec>
          {showTraffic && (
            <Spec label={tPlans("card.traffic")}>{plan.traffic}</Spec>
          )}
          <Spec label={t("appSlots")}>{plan.app_slots}</Spec>
          <Spec label={t("connection")}>{spaced(plan.connection_speed)}</Spec>
          {boostEnabled && (
            <Spec label="App Boost">{tPlans("card.included")}</Spec>
          )}
          <Spec label="Windows VPS">
            {supportsWindowsVps(plan, group)
              ? tPlans("card.windows_vps_supported")
              : t("planAndUp", { plan: `NG-${WINDOWS_TIER}` })}
          </Spec>
          <Spec label={tIpv4("title")}>
            {t("addonPrice", { price: DEDICATED_IPV4_PRICE })}
          </Spec>
          <Spec label={tBackups("title")}>{t("backupsToSecond")}</Spec>
          {plan.raid && <Spec label="RAID">{plan.raid}</Spec>}
          {plan.number_of_disks ? (
            <Spec label={tPlans("card.disks")}>{plan.number_of_disks}</Spec>
          ) : null}
        </dl>
        {excluded.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t border-kumo-hairline pt-2 text-xs text-kumo-subtle">
            <span className="w-full">{t("notIncluded")}</span>
            {excluded.map((category) => (
              <Link
                key={category}
                href={`${kumoRoutes.apps}?category=${encodeURIComponent(category)}`}
              >
                <Badge variant="secondary">{category}</Badge>
              </Link>
            ))}
          </div>
        )}
        {available ? (
          <LinkButton
            href={orderUrl}
            variant="primary"
            className="mt-auto w-full justify-center"
            external
            // Counted here with the plan's details, so the listener that
            // counts every other billing link leaves this one alone.
            data-appbox-checkout-tracked="manual"
            onClick={(event) => {
              event.currentTarget.href = trackBeginCheckout(
                orderLinks ? orderLinks.prepareUrl(orderUrl) : orderUrl,
                "plan_card_click",
                {
                  billing_product_id: plan.product_id,
                  billing_cycle: cycle,
                  plan_title: plan.title,
                  plan_short_title: plan.short_title,
                  plan_group: group.title
                }
              )
            }}
          >
            {t("orderNow")}
          </LinkButton>
        ) : (
          <LinkButton
            href={orderUrl}
            variant="secondary"
            className="mt-auto w-full justify-center"
            external
          >
            {t("contactUs")}
          </LinkButton>
        )}
      </LayerCard.Primary>
    </LayerCard>
  )
}

/** One plan group: its own billing cycle and a row of cards that scrolls sideways. */
function PlanGroup({
  group,
  affiliateId,
  boostEnabled,
  showTraffic,
  orderLinks
}: {
  group: Group
  affiliateId?: string
  boostEnabled: boolean
  showTraffic: boolean
  orderLinks?: OrderLinks
}) {
  const tPlans = useTranslations("plans")
  const [cycle, setCycle] = useState<Cycle>("monthly")
  const [more, setMore] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const update = useCallback(() => {
    const scroll = scrollRef.current
    if (!scroll) return
    const max = scroll.scrollWidth - scroll.clientWidth
    // Right to left, scrollLeft runs from 0 down to -max.
    setMore(max > 1 && Math.abs(scroll.scrollLeft) < max - 1)
  }, [])

  useEffect(() => {
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [update, cycle])

  const plans = [...group.plans].sort((a, b) => a.sort - b.sort)

  return (
    <div className="ks-group">
      <div className="ks-group-head">
        <div>
          <h3 className="text-lg font-semibold">
            {group.title.replace(/ Pricing$/, "")}
          </h3>
          <p className="mt-1 text-kumo-subtle">{group.description}</p>
        </div>
        <Tabs
          variant="segmented"
          tabs={CYCLES.map((value) => ({
            value,
            label: tPlans(`billing_cycles.${value}`)
          }))}
          value={cycle}
          onValueChange={(value) => setCycle(value as Cycle)}
        />
      </div>
      <div className="ks-scrollwrap">
        <div
          ref={scrollRef}
          className={cn("ks-scroll", more && "ks-fade-end")}
          onScroll={update}
        >
          <div className="ks-cards">
            {plans.map((plan) => (
              <PlanCard
                key={plan.product_id}
                plan={plan}
                group={group}
                cycle={cycle}
                affiliateId={affiliateId}
                boostEnabled={boostEnabled}
                showTraffic={showTraffic}
                orderLinks={orderLinks}
              />
            ))}
          </div>
        </div>
        <span className={cn("ks-arrow", more && "ks-on")} aria-hidden="true">
          <CaretRightIcon size={40} />
        </span>
      </div>
    </div>
  )
}

/** Every plan group from the billing feed, in the feed's order, as on the older page. */
export function Plans({
  plans,
  affiliateId,
  boostEnabled,
  showTraffic,
  orderLinks
}: {
  plans: PlansData
  affiliateId?: string
  boostEnabled: boolean
  /** Off when the section heading already says traffic is unmetered. */
  showTraffic: boolean
  orderLinks?: OrderLinks
}) {
  return (
    <>
      {plans.data.map((group) => (
        <PlanGroup
          key={group.slug}
          group={group}
          affiliateId={affiliateId}
          boostEnabled={boostEnabled}
          showTraffic={showTraffic}
          orderLinks={orderLinks}
        />
      ))}
    </>
  )
}
