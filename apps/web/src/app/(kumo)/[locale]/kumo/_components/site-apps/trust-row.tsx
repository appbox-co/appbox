/*
 * Pieces of the line of facts under a public page's heading (publisher,
 * rating, website and so on), shared by the app and alternatives pages.
 */

export function Separator() {
  return <span className="ks-sep" aria-hidden="true" />
}

/** A link's host name, as the line shows it: example.com, not the URL. */
export function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
