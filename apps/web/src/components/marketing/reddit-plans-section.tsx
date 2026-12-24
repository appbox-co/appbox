"use client"

import type { ComponentProps } from "react"
import { useCallback } from "react"
import type { PlansData } from "@/components/ui/plans"
import Plans from "@/components/ui/plans"
import type { RedditCampaignAttribution } from "@/lib/reddit-campaign-attribution"
import { directRedditOrderUrl, redditOrderUrl } from "@/lib/reddit-order-url"
import { hasAdvertisingConsent } from "@/lib/tracking-consent"

interface RedditPlansSectionProps {
  plansData: PlansData
  landingId: string
  attribution: RedditCampaignAttribution
  eyebrow: string
  heading: string
  description: string
  messages: ComponentProps<typeof Plans>["messages"]
}

export function RedditPlansSection({
  plansData,
  landingId,
  attribution,
  eyebrow,
  heading,
  description,
  messages
}: RedditPlansSectionProps) {
  const prepareCheckoutUrl = useCallback(
    (url: string) =>
      hasAdvertisingConsent() ? directRedditOrderUrl(url) : url,
    []
  )

  return (
    <section id="plans-section" className="scroll-mt-4 pt-4">
      <div className="mb-2 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          {heading}
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">{description}</p>
      </div>

      <Plans
        data={plansData.data}
        messages={messages}
        buildBillingUrl={({ billingCycle, baseBillingUrl }) =>
          redditOrderUrl(baseBillingUrl, billingCycle, landingId, attribution)
        }
        prepareCheckoutUrl={prepareCheckoutUrl}
      />
    </section>
  )
}
