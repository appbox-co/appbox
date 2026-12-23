import { Suspense } from "react"
import type { Metadata } from "next"
import { siteConfig } from "@/config/site"
import { AuthFrame } from "../../_components/auth/auth-frame"
import { ForgotPasswordView } from "../../_components/auth/forgot-password-view"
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
    path: kumoRoutes.forgotPassword,
    title: siteConfig.name
  })
}

/** useSearchParams (in the frame) needs a Suspense boundary above it. */
export default function KumoForgotPasswordPage() {
  return (
    <Suspense>
      <AuthFrame>
        <ForgotPasswordView />
      </AuthFrame>
    </Suspense>
  )
}
