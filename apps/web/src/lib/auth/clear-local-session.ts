/** Removes this browser's session cookie without signing out on the server. */
export function clearLocalSession() {
  return fetch("/api/auth/logout?local=1", {
    method: "POST",
    credentials: "include",
    cache: "no-store"
  }).catch(() => {})
}
