"use client"

import { useTranslations } from "next-intl"
import { Button } from "@cloudflare/kumo"
import { Icons } from "@/components/shared/icons"
import { AuthHeading } from "./auth-frame"

/** In place of a signed-in page when the API couldn't say who is signed in. */
export function SignInUnchecked() {
  const t = useTranslations("kumo.auth")
  const tCommon = useTranslations("kumo.common")

  return (
    <main className="mx-auto grid min-h-dvh max-w-96 content-center justify-items-start gap-6 px-4 py-16">
      <Icons.sitename className="h-6 w-auto text-kumo-default" />
      <AuthHeading
        title={t("checkFailedTitle")}
        description={t("checkFailedDescription")}
      />
      <Button variant="primary" onClick={() => window.location.reload()}>
        {tCommon("retry")}
      </Button>
    </main>
  )
}
