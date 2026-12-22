import {
  collectRedditAttributionFromSearchParams,
  sanitizeAttributionValue,
  type RedditCampaignAttribution
} from "@/lib/reddit-campaign-attribution"

const BILLING_URL = "https://billing.appbox.co/order.php"
const ALLOWED_BILLING_CYCLES = new Set([
  "monthly",
  "quarterly",
  "semiannually",
  "annually"
])
const UTM_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term"
] as const

/** What an order link carries on to billing when it goes there directly. */
const DIRECT_BILLING_PARAMS = [
  "pid",
  "billingcycle",
  "promocode",
  ...UTM_PARAMS,
  "rdt_cid",
  "landing_id"
]

function sanitizeProductId(value: string | null) {
  const sanitizedValue = sanitizeAttributionValue(value)
  if (!sanitizedValue || !/^\d+$/.test(sanitizedValue)) return undefined

  return sanitizedValue
}

function sanitizeBillingCycle(value: string | null) {
  const sanitizedValue = sanitizeAttributionValue(value)
  if (!sanitizedValue || !ALLOWED_BILLING_CYCLES.has(sanitizedValue)) {
    return "monthly"
  }

  return sanitizedValue
}

function sanitizePromoCode(value: string | null) {
  const sanitizedValue = sanitizeAttributionValue(value)
  if (!sanitizedValue || !/^[a-z0-9_-]+$/i.test(sanitizedValue)) {
    return undefined
  }

  return sanitizedValue
}

export function buildRedditOrderBillingUrl(searchParams: URLSearchParams) {
  const productId = sanitizeProductId(searchParams.get("pid"))

  if (!productId) {
    return null
  }

  const billingCycle = sanitizeBillingCycle(searchParams.get("billingcycle"))
  const promoCode = sanitizePromoCode(searchParams.get("promocode"))
  const landingId = sanitizeAttributionValue(searchParams.get("landing_id"))
  const attribution = collectRedditAttributionFromSearchParams(searchParams)

  const billingUrl = new URL(BILLING_URL)
  billingUrl.searchParams.set("spage", "product")
  billingUrl.searchParams.set("a", "add")
  billingUrl.searchParams.set("pid", productId)
  billingUrl.searchParams.set("billingcycle", billingCycle)

  if (promoCode) {
    billingUrl.searchParams.set("promocode", promoCode)
  }

  if (landingId) {
    billingUrl.searchParams.set("landing_id", landingId)
  }

  UTM_PARAMS.forEach((param) => {
    const value = attribution[param]
    if (value) {
      billingUrl.searchParams.set(param, value)
    }
  })

  if (attribution.rdt_cid) {
    billingUrl.searchParams.set("rdt_cid_present", "1")
  }

  return {
    billingUrl,
    attribution,
    landingId,
    productId,
    billingCycle
  }
}

/**
 * The Reddit page's own order link for a plan: /reddit/order counts the click
 * against the visit, then goes on to billing.
 */
export function redditOrderUrl(
  planBillingUrl: string,
  billingCycle: string,
  landingId: string,
  attribution: RedditCampaignAttribution
) {
  const { searchParams } = new URL(planBillingUrl)
  const productId = searchParams.get("pid")
  if (!productId) return planBillingUrl

  const orderParams = new URLSearchParams({
    pid: productId,
    billingcycle: billingCycle,
    landing_id: landingId
  })
  const promoCode = searchParams.get("promocode")
  if (promoCode) orderParams.set("promocode", promoCode)
  Object.entries(attribution).forEach(([key, value]) => {
    if (value) orderParams.set(key, value)
  })
  return `/reddit/order?${orderParams.toString()}`
}

/**
 * For a visitor who agreed to advertising cookies: straight to billing with
 * the click id, which /reddit/order leaves out.
 */
export function directRedditOrderUrl(orderUrl: string) {
  const { pathname, searchParams } = new URL(orderUrl, BILLING_URL)
  if (pathname !== "/reddit/order" || !searchParams.get("pid")) return orderUrl

  const billingUrl = new URL(BILLING_URL)
  billingUrl.searchParams.set("spage", "product")
  billingUrl.searchParams.set("a", "add")
  DIRECT_BILLING_PARAMS.forEach((param) => {
    const value = searchParams.get(param)
    if (value) billingUrl.searchParams.set(param, value)
  })
  billingUrl.searchParams.set("appbox_tracking_consent", "1")
  return billingUrl.toString()
}
