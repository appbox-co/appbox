import { kumoRoutes } from "./kumo-routes"

/** "Nextcloud" from "Next%63loud"; null for a stray % that doesn't decode. */
function decoded(part: string) {
  try {
    return decodeURIComponent(part)
  } catch {
    return null
  }
}

/**
 * The Kumo page a link in Appbox's content points to, if it has one: an app's
 * page, the catalogue, the blog, a post, the docs, a docs page or a policy. Links into the current design's
 * App Store name the app by id, which `apps` resolves; an id it doesn't know
 * opens the catalogue. Used by the alternatives pages, the blog, the docs and
 * the policies.
 */
export function kumoHref(
  url: string,
  apps: { id?: number; display_name: string }[] = []
): string | null {
  const path = url.replace(/^https:\/\/(www\.)?appbox\.co(?=\/)/, "")

  const byName = path.match(/^\/apps\/([^/?#]+)\/?$/)
  if (byName) {
    const name = decoded(byName[1])
    return name ? kumoRoutes.app(name) : kumoRoutes.apps
  }
  const byId = path.match(/^\/appstore\/app\/(\d+)\/?$/)
  if (byId) {
    const app = apps.find((item) => item.id === Number(byId[1]))
    return app ? kumoRoutes.app(app.display_name) : kumoRoutes.apps
  }
  // A post, with or without its language: /blog/de/launch-week or /blog/launch-week
  const post = path.match(/^\/blog\/(?:[a-z]{2}(?:-[a-z]+)?\/)?([^/?#]+)\/?$/i)
  if (post) {
    const slug = decoded(post[1])
    return slug ? kumoRoutes.blogPost(slug) : kumoRoutes.blog
  }
  if (/^\/blog\/?$/.test(path)) return kumoRoutes.blog
  // A docs page keeps its section link: /docs/developer-api/endpoints#scopes
  const doc = path.match(/^\/docs(?:\/([^?#]+?))?\/?(#[^?]*)?$/)
  if (doc) {
    const page = doc[1] ? decoded(doc[1]) : ""
    if (page === null) return kumoRoutes.docs
    return (page ? kumoRoutes.doc(page) : kumoRoutes.docs) + (doc[2] ?? "")
  }
  // A policy keeps its section link too: /policies/refund-policy#how-to-request-a-refund
  const policy = path.match(/^\/policies(?:\/([^/?#]+))?\/?(#[^?]*)?$/)
  if (policy) {
    const slug = policy[1] ? decoded(policy[1]) : ""
    if (slug === null) return kumoRoutes.policies
    return (
      (slug ? kumoRoutes.policy(slug) : kumoRoutes.policies) + (policy[2] ?? "")
    )
  }
  return /^\/apps\/?$/.test(path) ? kumoRoutes.apps : null
}
