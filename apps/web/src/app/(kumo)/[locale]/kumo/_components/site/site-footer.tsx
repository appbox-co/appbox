import { useTranslations } from "next-intl"
import { Icons } from "@/components/shared/icons"
import { InfoEmail } from "@/components/shared/info-email"
import { siteConfig } from "@/config/site"
import { kumoRoutes } from "../kumo-routes"
import { PageLink } from "../page-link"

interface FooterColumn {
  title: string
  links: { title: string; href: string }[]
}

export function SiteFooter() {
  const t = useTranslations("kumo.site")
  const tSite = useTranslations("site")
  const tSidebar = useTranslations("dashboard.sidebar")
  const columns: FooterColumn[] = [
    {
      title: tSite("navigation.product"),
      links: [
        { title: tSite("navigation.apps"), href: kumoRoutes.apps },
        { title: t("footer.plans"), href: kumoRoutes.plans },
        { title: "VPS", href: `${kumoRoutes.apps}?category=VPS` },
        { title: "OpenClaw", href: kumoRoutes.app("OpenClaw") }
      ]
    },
    {
      title: tSite("navigation.resources"),
      links: [
        { title: tSite("words.docs"), href: kumoRoutes.docs },
        { title: tSite("navigation.blog"), href: kumoRoutes.blog },
        {
          title: tSite("navigation.alternatives"),
          href: kumoRoutes.alternatives
        }
      ]
    },
    {
      title: t("footer.support"),
      links: [
        {
          title: t("footer.contactUs"),
          href: "https://billing.appbox.co/contact.php"
        },
        {
          title: tSidebar("knowledgebase"),
          href: "https://billing.appbox.co/knowledgebase"
        },
        { title: t("serviceStatus"), href: "https://status.appbox.co" }
      ]
    },
    {
      title: tSite("words.legal"),
      links: [
        {
          title: t("footer.terms"),
          href: kumoRoutes.policy("terms-of-service")
        },
        {
          title: t("footer.privacy"),
          href: kumoRoutes.policy("global-privacy-practices")
        },
        { title: t("footer.allPolicies"), href: kumoRoutes.policies }
      ]
    }
  ]

  return (
    <footer className="ks-cell ks-foot">
      <div>
        <Icons.sitename className="h-5 w-auto text-kumo-default" />
        <p className="mt-2.5 max-w-[26ch] text-kumo-subtle">
          {t("footer.tagline")}
        </p>
      </div>
      {columns.map((column) => (
        <div key={column.title}>
          <h2 className="mb-2.5 text-sm font-normal text-kumo-subtle">
            {column.title}
          </h2>
          <ul>
            {column.links.map((link) => (
              <li key={link.title}>
                <PageLink href={link.href}>{link.title}</PageLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="ks-foot-bar">
        <span>© {new Date().getFullYear()} Appbox</span>
        <span className="flex gap-4">
          <InfoEmail />
          <a
            href={siteConfig.links.github.url}
            target="_blank"
            rel="noreferrer"
          >
            {siteConfig.links.github.label}
          </a>
        </span>
      </div>
    </footer>
  )
}
