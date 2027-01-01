import {
  postPassword,
  postTwoFactor,
  type SignInResult,
  type TwoFactorResult
} from "@/api/account/sign-in"
import { startWebSession } from "@/api/account/web-session"
import { ApiError, apiPost } from "@/api/client"
import { getSafeAuthRedirect } from "@/lib/auth/safe-redirect"
import { localiseDestination } from "./localise-destination"
import { getPasskey, PasskeyCancelled } from "./webauthn"

/*
 * What the sign-in pages send, kept apart from what they render. The requests
 * are the older design's sign-in pages', unchanged.
 */

/**
 * A passkey proves both who you are and that you hold the device, so it skips
 * the two-factor step. Closing the browser's passkey prompt is not an error.
 */
export type PasskeyResult =
  | { kind: "signed-in" }
  | { kind: "cancelled" }
  | { kind: "error"; message?: string }

export type RequestResult = { ok: true } | { ok: false; message?: string }

interface SignInActions {
  signIn: (email: string, password: string) => Promise<SignInResult>
  verifyTwoFactor: (
    token: string,
    code: string,
    useRecovery: boolean
  ) => Promise<TwoFactorResult>
  /** Runs the browser's passkey prompt and signs in with what it returns. */
  signInWithPasskey: () => Promise<PasskeyResult>
  /**
   * Offers passkeys in the email field's autofill list and signs in with one
   * if it is picked there. Settles once that happens or `signal` aborts.
   */
  passkeyAutofill: (signal: AbortSignal) => Promise<PasskeyResult>
  /** Goes to the page the person was heading for, now signed in. */
  finish: (destination: string) => void
}

/** The sign-in page itself, with or without a language in front. */
const SIGN_IN_PAGE = /^\/(?:[\w-]+\/)?login(?:[/?#]|$)/

/**
 * Where to go once signed in: the page asked for in `?redirect=` if it is a
 * safe same-site path other than the sign-in page, otherwise the dashboard.
 */
export function signInDestination(redirect: string | null, home: string) {
  return redirect &&
    getSafeAuthRedirect(redirect) === redirect &&
    !SIGN_IN_PAGE.test(redirect)
    ? redirect
    : home
}

/* -------------------------------------------------------------------------- */
/*  Requests                                                                   */
/* -------------------------------------------------------------------------- */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://api.appbox.co/v1"

/** The API's error shape for the password reset endpoints. */
function extractApiError(data: {
  error?: string | { message?: string }
  message?: string
}): string | undefined {
  return (
    (typeof data.error === "string" ? data.error : data.error?.message) ||
    data.message ||
    undefined
  )
}

/** Sends the reset link to `email`. */
export async function putForgot(email: string): Promise<RequestResult> {
  const res = await fetch(`${API_BASE_URL}/users/forgot`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ email })
  })
  const data = await res.json()

  return res.ok ? { ok: true } : { ok: false, message: extractApiError(data) }
}

/** Sets a new password with the token from the reset link. */
export async function postReset(
  token: string,
  password: string
): Promise<RequestResult> {
  const res = await fetch(`${API_BASE_URL}/users/forgot`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ mail_token: token, password })
  })
  const data = await res.json()

  return res.ok ? { ok: true } : { ok: false, message: extractApiError(data) }
}

interface PasskeyChallenge {
  options: Record<string, unknown>
  challenge_token: string
}

/**
 * Passkey sign-in goes straight to the API, as the password does (see
 * @/api/account/sign-in).
 */
async function passkeySignIn(
  conditional: boolean,
  signal?: AbortSignal
): Promise<PasskeyResult> {
  let challenge: PasskeyChallenge
  try {
    challenge = await apiPost<PasskeyChallenge>(
      "users/authenticate/passkey/options",
      {}
    )
  } catch (error) {
    // Autofill is an offer, not something the person asked for: if the API
    // cannot start one, just make no offer (and do not ask again and again).
    if (conditional) return { kind: "cancelled" }
    if (error instanceof ApiError) {
      return { kind: "error", message: error.message }
    }
    throw error
  }

  try {
    const credential = await getPasskey(challenge.options, {
      conditional,
      signal
    })
    await apiPost("users/authenticate/passkey", {
      challenge_token: challenge.challenge_token,
      credential
    })
    await startWebSession()
    return { kind: "signed-in" }
  } catch (error) {
    if (error instanceof PasskeyCancelled) return { kind: "cancelled" }
    if (error instanceof ApiError) {
      return { kind: "error", message: error.message }
    }
    throw error
  }
}

/**
 * The API sets the session cookie, so the page after signing in is a full
 * load, as in the older design: the client router would otherwise reuse the
 * signed-out state.
 */
export function signInActions(locale: string): SignInActions {
  return {
    signIn: postPassword,
    verifyTwoFactor: postTwoFactor,
    signInWithPasskey: () => passkeySignIn(false),
    passkeyAutofill: (signal) => passkeySignIn(true, signal),
    finish: (destination) =>
      window.location.replace(localiseDestination(destination, locale))
  }
}
