import { Suspense } from "react"
import type { Metadata } from "next"
import { siteConfig } from "@/config/site"
import { AuthFrame } from "../../_components/auth/auth-frame"
import { SignInView } from "../../_components/auth/sign-in-view"
import { kumoRoutes } from "../../_components/kumo-routes"
import { pageMetadata } from "../../_components/site/page-metadata"

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  return pageMetadata({
    locale,
    path: kumoRoutes.signIn,
    title: siteConfig.name
  })
}

/** useSearchParams needs a Suspense boundary above it. */
export default function KumoSignInPage() {
  return (
    <Suspense>
      <AuthFrame>
        <SignInView />
      </AuthFrame>
    </Suspense>
  )
}
