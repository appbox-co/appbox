import { ApiError, apiGet } from "@/api/client"
import { postPassword, postTwoFactor } from "./sign-in"

/**
 * Sensitive account changes need a sign-in from the last few minutes. The API
 * refuses them with one of these messages otherwise; the page then asks for
 * the password again and retries.
 */
export function isRecentAuthError(error: unknown) {
  if (!(error instanceof ApiError) || error.status !== 403) {
    return false
  }

  const message = error.message.toLowerCase()
  return (
    message.includes("recent authentication is required") ||
    message.includes("recent user authentication is required") ||
    message.includes("auth: recent authentication required")
  )
}

/** What is sent to sign in again: the password first, then a code if asked. */
export type ReauthRequest =
  | { password: string }
  | { code: string; two_factor_token: string; use_recovery: boolean }

export interface ReauthResult {
  ok: boolean
  error?: string
  two_factor_required?: boolean
  two_factor_token?: string
}

/** Signs in again, to the account that is signed in. */
export async function postReauth(
  request: ReauthRequest
): Promise<ReauthResult> {
  if ("code" in request) {
    const result = await postTwoFactor(
      request.two_factor_token,
      request.code,
      request.use_recovery
    )
    return result.kind === "error"
      ? { ok: false, error: result.message }
      : { ok: true }
  }

  const { email } = await apiGet<{ email: string }>("users/validate_token")
  const result = await postPassword(email, request.password)
  if (result.kind === "error") return { ok: false, error: result.message }
  return result.kind === "two-factor"
    ? { ok: true, two_factor_required: true, two_factor_token: result.token }
    : { ok: true }
}
