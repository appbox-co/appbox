import { ApiError, apiPost } from "@/api/client"

/*
 * Signing in with a password goes from the browser straight to the API, not
 * through a route handler: the API records and limits sign-ins per IP
 * address, and behind a route handler every visitor would share the web
 * server's. The API's answer sets the session cookie itself.
 *
 * Confirming a password while signed in (/api/auth/reauth) does go through a
 * route handler, so those sign-ins are recorded with the web server's address.
 */

export type SignInResult =
  | { kind: "signed-in" }
  | { kind: "two-factor"; token: string }
  | { kind: "error"; message?: string }

export type TwoFactorResult =
  | { kind: "signed-in"; recoveryCodesExhausted: boolean }
  | { kind: "error"; message?: string }

/** The API's reason for refusing. Anything else, an outage say, is thrown. */
function refusal(error: unknown): { kind: "error"; message: string } {
  if (error instanceof ApiError && error.status < 500) {
    return { kind: "error", message: error.message }
  }
  throw error
}

export async function postPassword(
  email: string,
  password: string
): Promise<SignInResult> {
  try {
    const data = await apiPost<{
      requires_2fa?: boolean
      two_factor_token?: string
    }>("users/authenticate/username", {
      email,
      password,
      firstname: "",
      lastname: ""
    })
    return data.requires_2fa
      ? { kind: "two-factor", token: data.two_factor_token ?? "" }
      : { kind: "signed-in" }
  } catch (error) {
    return refusal(error)
  }
}

export async function postTwoFactor(
  token: string,
  code: string,
  useRecovery: boolean
): Promise<TwoFactorResult> {
  try {
    const data = await apiPost<{ recovery_codes_exhausted?: boolean }>(
      useRecovery
        ? "users/2fa/authenticate/recovery"
        : "users/2fa/authenticate",
      { two_factor_token: token, code }
    )
    return {
      kind: "signed-in",
      recoveryCodesExhausted: Boolean(data.recovery_codes_exhausted)
    }
  } catch (error) {
    return refusal(error)
  }
}
