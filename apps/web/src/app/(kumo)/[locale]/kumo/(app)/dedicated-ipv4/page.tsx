"use client"

import { ROUTES } from "@/constants/routes"
import { useAccountShell } from "../_lib/use-account-shell"
import { AppShell } from "../../_components/app-shell"
import { COPY } from "../../_components/dedicated-ipv4/copy"
import { DedicatedIpv4View } from "../../_components/dedicated-ipv4/dedicated-ipv4-view"
import { useDedicatedIpv4Enabled } from "../../_components/dedicated-ipv4/use-dedicated-ipv4-enabled"
import { Panel } from "../../_components/ui/panel"

/** Kumo's dedicated IPv4 page, on live account data (Launch Week day 4). */
export default function KumoDedicatedIpv4Page() {
  const { shell } = useAccountShell()
  const enabled = useDedicatedIpv4Enabled()

  return (
    <AppShell
      width="wide"
      title={COPY.title}
      currentDesignHref={ROUTES.DEDICATED_IPV4}
      {...shell}
    >
      {enabled ? (
        <DedicatedIpv4View />
      ) : (
        <Panel title={COPY.title}>
          <p className="text-kumo-subtle">{COPY.notAvailable}</p>
        </Panel>
      )}
    </AppShell>
  )
}
