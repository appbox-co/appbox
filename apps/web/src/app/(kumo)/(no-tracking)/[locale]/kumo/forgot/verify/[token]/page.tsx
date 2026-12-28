"use client"

import { Suspense } from "react"
import { useParams } from "next/navigation"
import { AuthFrame } from "@/app/(kumo)/[locale]/kumo/_components/auth/auth-frame"
import { ResetPasswordView } from "@/app/(kumo)/[locale]/kumo/_components/auth/reset-password-view"

function KumoResetPassword() {
  const { token } = useParams<{ token: string }>()

  return (
    <AuthFrame>
      <ResetPasswordView token={token} />
    </AuthFrame>
  )
}

/** useSearchParams (in the frame) needs a Suspense boundary above it. */
export default function KumoResetPasswordPage() {
  return (
    <Suspense>
      <KumoResetPassword />
    </Suspense>
  )
}
