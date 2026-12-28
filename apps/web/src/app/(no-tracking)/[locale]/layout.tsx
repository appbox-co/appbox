import type { ComponentProps } from "react"
import { SiteDocument } from "@/app/[locale]/_components/site-document"

export { generateMetadata, viewport } from "@/app/[locale]/layout"

/**
 * Root layout of the pages with a secret in their address, such as the token
 * in an emailed link. Analytics and ad tags read the address themselves, so
 * these pages load none, and send no referrer to the page opened next.
 *
 * It has to be a root layout: moving between two of those is a full page load,
 * so a tag loaded on another page never sees these addresses either. The Kumo
 * pages have one of their own, app/(kumo)/(no-tracking).
 *
 * When you add a page, add it to scripts/test-no-tracking-pages.mjs too, and
 * check that signInPath() in query-provider.tsx leaves its secret out.
 */
export default function NoTrackingLayout(
  props: Omit<ComponentProps<typeof SiteDocument>, "tracking">
) {
  return <SiteDocument {...props} tracking={false} />
}
