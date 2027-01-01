import { apiDelete, ApiError, apiPost } from "@/api/client"

/*
 * The API and the website each keep the session in a cookie that only they
 * get. A cookie for all of appbox.co would also go to customers' servers, where
 * their apps answer on the same host names.
 */

async function postOwnRoute(path: string, body?: unknown) {
  const response = await fetch(path, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })
  // Read the body, so the browser has dealt with the whole answer, its cookies
  // included, before a page navigates away.
  await response.text()
  if (!response.ok) {
    throw new ApiError(response.status, response.statusText, path)
  }
}

/** Gives the website's server its own copy of the API's session. */
export async function startWebSession(): Promise<void> {
  await postOwnRoute("/api/auth/session", await apiPost("users/session/web"))
}

/** Signs out: at the API, which ends the session, and then at the website. */
export async function endSession(): Promise<void> {
  await apiDelete("users/signout")
  await postOwnRoute("/api/auth/logout?local=1")
}
