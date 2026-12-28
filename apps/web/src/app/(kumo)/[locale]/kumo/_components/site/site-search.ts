/*
 * What the ⌘K search lists for everyone: the catalogue's apps, the docs as
 * their sidebar lists them, and the blog posts in the visitor's language.
 * Server-side, so the layouts can build it.
 */
import type { App } from "@/api/appbox/hooks/use-apps"
import { getAllBlogs } from "@/lib/content"
import { kumoRoutes } from "../kumo-routes"
import { docSections } from "../site-docs/docs-data"
import { catalogueApp, type CatalogueApp } from "../site-home/catalogue"

export interface SiteSearchData {
  apps: (CatalogueApp & { id?: number })[]
  docs: { title: string; section: string; href: string }[]
  posts: { title: string; date: string; href: string }[]
}

export async function siteSearchData(
  locale: string,
  apps: App[]
): Promise<SiteSearchData> {
  // Content slugs start with their language: "en/platform/app-boost".
  const inLocale = (slug: string) => slug.split("/")[0] === locale
  const withoutLocale = (slug: string) => slug.split("/").slice(1)

  return {
    apps: [...apps]
      .sort((a, b) => a.display_name.localeCompare(b.display_name))
      .map((app) => ({ ...catalogueApp(app), id: app.id })),
    // The pages the docs' sidebar lists, so the two agree
    docs: (await docSections(locale)).flatMap((section) =>
      section.pages.map((page) => ({
        title: page.title,
        section: section.title,
        href: kumoRoutes.doc(page.path)
      }))
    ),
    posts: getAllBlogs()
      .filter((post) => inLocale(post.slugAsParams))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((post) => ({
        title: post.title,
        date: post.date,
        href: kumoRoutes.blogPost(withoutLocale(post.slugAsParams).join("/"))
      }))
  }
}
