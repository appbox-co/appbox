"use client"

import { useTranslations } from "next-intl"
import { useApiKeyScopes } from "@/api/account/hooks/use-account"
import {
  useOAuthGrants,
  useRevokeOAuthGrant
} from "@/api/oauth/hooks/use-oauth"
import { ROUTES } from "@/constants/routes"
import { toLoadable } from "../../_lib/use-account-apps"
import { useAccountShell } from "../../_lib/use-account-shell"
import { ConnectedAppsView } from "../../../_components/account/connected-apps-view"
import { useConnectedAppsEnabled } from "../../../_components/account/use-connected-apps-enabled"
import { AppShell } from "../../../_components/app-shell"
import { Panel } from "../../../_components/ui/panel"

/** The list, on live account data. Asked for only once the page is open. */
function ConnectedApps() {
  const grants = useOAuthGrants()
  const scopes = useApiKeyScopes()
  const revoke = useRevokeOAuthGrant()

  return (
    <ConnectedAppsView
      grants={toLoadable(grants, (data) => data ?? [])}
      scopeCatalog={scopes.data}
      onRevoke={(id) => revoke.mutateAsync(id)}
    />
  )
}

/** Kumo's Connected apps page (Launch Week day 5). */
export default function KumoConnectedAppsPage() {
  const t = useTranslations("account.connectedApps")
  const { shell } = useAccountShell()
  const enabled = useConnectedAppsEnabled()

  return (
    <AppShell
      width="wide"
      title={t("title")}
      currentDesignHref={ROUTES.CONNECTED_APPS}
      {...shell}
    >
      {enabled ? (
        <ConnectedApps />
      ) : (
        <Panel title={t("title")}>
          <p className="text-kumo-subtle">{t("notAvailable")}</p>
        </Panel>
      )}
    </AppShell>
  )
}
