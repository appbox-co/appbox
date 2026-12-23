"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Dialog, LinkButton } from "@cloudflare/kumo"
import { DownloadSimpleIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"

/**
 * Install on the public app page. Signed in, it opens the App Store's app
 * page with the install form open. Signed out, a dialog offers sign-in, which
 * comes back to that same form, or the plans.
 */
export function InstallButton({
  appId,
  appName,
  slots,
  signedIn,
  inBand = false
}: {
  appId: number
  appName: string
  slots: number
  signedIn: boolean
  /** In the closing band: the band's white button, naming the app. */
  inBand?: boolean
}) {
  const t = useTranslations("kumo.appPage")
  const tApp = useTranslations("appstore.app")
  const [open, setOpen] = useState(false)
  const target = `${kumoRoutes.appStoreApp(appId)}?install=1`
  const label = inBand ? t("installApp", { name: appName }) : tApp("install")

  if (signedIn) {
    return inBand ? (
      <Link className="ks-btn-white" href={target}>
        {label}
      </Link>
    ) : (
      <LinkButton
        href={target}
        variant="primary"
        size="lg"
        icon={DownloadSimpleIcon}
        className="w-full justify-center"
      >
        {label}
      </LinkButton>
    )
  }

  return (
    <>
      {inBand ? (
        <button
          type="button"
          className="ks-btn-white"
          onClick={() => setOpen(true)}
        >
          {label}
        </button>
      ) : (
        <Button
          variant="primary"
          size="lg"
          icon={DownloadSimpleIcon}
          className="w-full justify-center"
          onClick={() => setOpen(true)}
        >
          {label}
        </Button>
      )}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog>
          <div className="grid grid-cols-1 gap-5 px-6 py-5">
            <div className="grid grid-cols-1 gap-1.5">
              <Dialog.Title className="text-lg font-semibold">
                {t("installApp", { name: appName })}
              </Dialog.Title>
              <Dialog.Description className="text-kumo-subtle">
                {t("installUses", { slots })}
              </Dialog.Description>
            </div>
            <p>{t("installBody", { name: appName })}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <LinkButton href={kumoRoutes.plans} variant="secondary">
                {t("seePlans")}
              </LinkButton>
              <LinkButton
                href={`${kumoRoutes.signIn}?redirect=${encodeURIComponent(target)}`}
                variant="primary"
              >
                {t("signInToInstall")}
              </LinkButton>
            </div>
          </div>
        </Dialog>
      </Dialog.Root>
    </>
  )
}
