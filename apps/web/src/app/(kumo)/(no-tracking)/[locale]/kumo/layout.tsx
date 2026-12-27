import type { ComponentProps } from "react"
import { KumoDocument } from "@/app/(kumo)/[locale]/kumo/_components/kumo-document"

export { generateMetadata, viewport } from "@/app/(kumo)/[locale]/kumo/layout"

/**
 * Root layout of the Kumo pages with a secret in their address. They load no
 * analytics or ad tags, for the reasons given in app/(no-tracking).
 */
export default function KumoNoTrackingLayout(
  props: Omit<ComponentProps<typeof KumoDocument>, "tracking">
) {
  return <KumoDocument {...props} tracking={false} />
}
