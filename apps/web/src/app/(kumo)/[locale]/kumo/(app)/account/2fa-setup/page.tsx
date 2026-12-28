"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { useQueryClient } from "@tanstack/react-query"
import {
  use2FAStatus,
  useDisable2FA,
  useGenerate2FA,
  useProfile,
  useRegenerateRecoveryCodes,
  useVerify2FA
} from "@/api/account/hooks/use-account"
import { useRouter } from "@/i18n/routing"
import { useAuth } from "@/providers/auth-provider"
import { useAccountShell } from "../../_lib/use-account-shell"
import { PasskeysPanel } from "../../../_components/account/passkeys-panel"
import { TwoFactorView } from "../../../_components/account/two-factor-view"
import { AppShell } from "../../../_components/app-shell"
import { kumoRoutes } from "../../../_components/kumo-routes"

/** The two-factor authentication page, on live account data. */
export default function KumoTwoFactorPage() {
  const t = useTranslations("kumo.account")
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user, logout } = useAuth()
  // Turning two-factor on ends the session on the server. A refused request
  // opens the sign-in page, which would lose the recovery codes, so from then
  // on every query on this page is off, the shell's search included. (The
  // passkeys panel isn't on the page during setup.)
  const [sessionEnding, setSessionEnding] = useState(false)
  const { shell } = useAccountShell({ enabled: !sessionEnding })
  const { data: profile } = useProfile(sessionEnding ? 0 : user.id)
  const { data: twoFactorStatus } = use2FAStatus(!sessionEnding)

  const generate2FA = useGenerate2FA()
  const verify2FA = useVerify2FA()
  const regenerate = useRegenerateRecoveryCodes()
  const disable2FA = useDisable2FA()

  // As on the older page: the session's own flag is checked fresh on every
  // page load, so it is safe to show at once; the status request overrides it
  // when it answers, and adds the detail.
  const enabled =
    twoFactorStatus?.enabled ??
    profile?.two_factor_enabled ??
    user.two_factor_enabled

  return (
    <AppShell width="narrow" title={t("twoFactor.title")} {...shell}>
      <TwoFactorView
        enabled={enabled}
        status={twoFactorStatus}
        onStartSetup={() => generate2FA.mutateAsync()}
        onVerify={async (code) => {
          // Before the code is sent, not after: the websocket drops as soon as
          // the session ends, and its reconnect, which refetches every query
          // that is on, can come before the API's answer. They stay off if the
          // code is refused: the page keeps what it has loaded.
          setSessionEnding(true)
          await queryClient.cancelQueries()
          const result = await verify2FA.mutateAsync({ code })
          // The browser's own copy of the session goes too.
          queryClient.clear()
          await fetch("/api/auth/logout?local=1", {
            method: "POST",
            credentials: "include",
            cache: "no-store"
          }).catch(() => {})
          return result
        }}
        onSetupDone={() => router.replace(kumoRoutes.signIn)}
        onRegenerate={(code) => regenerate.mutateAsync({ code })}
        onDisable={(code) => disable2FA.mutateAsync({ code })}
        onDisabled={() => logout()}
        passkeys={<PasskeysPanel />}
      />
    </AppShell>
  )
}
