import type { ReactNode } from "react"
import { kumoRoutes } from "../../_components/kumo-routes"
import { policyGroups } from "../../_components/site-policies/policies-data"
import { SideNav, SideNavMenu } from "../../_components/ui/side-nav"

const LABEL = "Policies"

/**
 * The policies' frame, as the docs': every policy in a column beside the
 * overview and each policy (behind a button on a narrow screen).
 */
export default async function KumoPoliciesLayout({
  children,
  params
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const sections = policyGroups((await params).locale).map((group) => ({
    id: group.title,
    title: group.title,
    pages: group.policies.map(({ slug, title }) => ({
      href: kumoRoutes.policy(slug),
      title
    }))
  }))
  return (
    <section className="ks-cell ks-docs">
      <aside className="ks-docs-side">
        <div className="ks-docs-side-in">
          <SideNav
            label={LABEL}
            overview={kumoRoutes.policies}
            sections={sections}
          />
        </div>
      </aside>
      <div className="min-w-0">
        <SideNavMenu
          label={LABEL}
          overview={kumoRoutes.policies}
          sections={sections}
        />
        {children}
      </div>
    </section>
  )
}
