import { Suspense } from "react"
import type { Metadata } from "next"
import { getCatalogue } from "../../_components/site-apps/catalogue-data"
import { SiteCatalogueView } from "../../_components/site-apps/catalogue-view"

export const metadata: Metadata = {
  title: "Apps · Appbox",
  description:
    "Install self-hosted apps on your Appbox in one click: file sync, media servers, automation, chat, and Linux and Windows VPS."
}

/** The public catalogue on Kumo: every app in the public feed. */
export default async function KumoAppsPage() {
  const apps = await getCatalogue()

  return (
    // The view reads its filters from the URL.
    <Suspense>
      <SiteCatalogueView apps={apps} />
    </Suspense>
  )
}
