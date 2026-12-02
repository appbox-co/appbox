"use client"

import { useState } from "react"
import { Button, Dialog, LinkButton } from "@cloudflare/kumo"
import { DownloadSimpleIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { slotCount } from "./app-page"

const COPY = {
  install: "Install",
  installApp: (name: string) => `Install ${name}`,
  uses: (slots: number) => `Uses ${slotCount(slots)}.`,
  body: (name: string) =>
    `Sign in and the install form opens with ${name} already chosen. New to Appbox? Pick a plan first, then install ${name} from the App Store.`,
  plans: "See plans",
  signIn: "Sign in to install"
} as const

/** Where the home page lists the plans. */
const PLANS = "/kumo#plans"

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
  const [open, setOpen] = useState(false)
  const target = `${kumoRoutes.appStoreApp(appId)}?install=1`
  const label = inBand ? COPY.installApp(appName) : COPY.install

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
                {COPY.installApp(appName)}
              </Dialog.Title>
              <Dialog.Description className="text-kumo-subtle">
                {COPY.uses(slots)}
              </Dialog.Description>
            </div>
            <p>{COPY.body(appName)}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <LinkButton href={PLANS} variant="secondary">
                {COPY.plans}
              </LinkButton>
              <LinkButton
                href={`${kumoRoutes.signIn}?redirect=${encodeURIComponent(target)}`}
                variant="primary"
              >
                {COPY.signIn}
              </LinkButton>
            </div>
          </div>
        </Dialog>
      </Dialog.Root>
    </>
  )
}
