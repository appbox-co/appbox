import type { ReactNode } from "react"
import { kumoRoutes } from "../../_components/kumo-routes"
import { docSections } from "../../_components/site-docs/docs-data"
import {
  DOCS_NAV_LABEL,
  DocsSidebar
} from "../../_components/site-docs/docs-nav"
import { SideNavMenu } from "../../_components/ui/side-nav"

/**
 * The docs' frame: every page in a column beside the overview and each page
 * (behind a "Docs pages" button on a narrow screen), as on Cloudflare's and
 * Vercel's docs.
 */
export default async function KumoDocsLayout({
  children,
  params
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const sections = docSections((await params).locale).map((section) => ({
    id: section.id,
    title: section.title,
    pages: section.pages.map(({ path, title }) => ({
      href: kumoRoutes.doc(path),
      title
    }))
  }))
  return (
    <section className="ks-cell ks-docs">
      <aside className="ks-docs-side">
        <DocsSidebar sections={sections} />
      </aside>
      <div className="min-w-0">
        <SideNavMenu
          label={DOCS_NAV_LABEL}
          overview={kumoRoutes.docs}
          sections={sections}
        />
        {children}
      </div>
    </section>
  )
}
