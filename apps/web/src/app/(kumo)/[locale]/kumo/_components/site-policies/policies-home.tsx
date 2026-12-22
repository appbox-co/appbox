"use client"

import { useTranslations } from "next-intl"
import { LinkButton } from "@cloudflare/kumo"
import { EnvelopeSimpleIcon, LifebuoyIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { LongDate } from "../ui/long-date"
import type { PolicyGroup } from "./policies-data"

/**
 * The policies overview: each topic's policies as rows, with when each last
 * changed, as on Vercel's and Cloudflare's legal pages.
 */
export function SitePoliciesHome({
  title,
  description,
  groups
}: {
  title: string
  description: string
  groups: PolicyGroup[]
}) {
  const t = useTranslations("kumo.policies")
  return (
    <div className="ks-docs-main ks-docs-home">
      <header className="ks-docs-home-head">
        <h1 className="ks-h1">{title}</h1>
        <p className="ks-doc-description max-w-prose">{description}</p>
      </header>

      {groups.map((group) => (
        <section key={group.title} className="ks-docs-block">
          <h2 className="ks-docs-h2">{t(group.title)}</h2>
          <ul className="ks-docs-rows">
            {group.policies.map((policy) => (
              <li key={policy.slug}>
                <Link href={kumoRoutes.policy(policy.slug)}>
                  {policy.updated ? (
                    <LongDate date={policy.updated} />
                  ) : (
                    <span />
                  )}
                  <span className="grid gap-0.5">
                    <span className="font-medium">{policy.title}</span>
                    <span className="ks-docs-note">{policy.description}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="ks-docs-block ks-docs-help">
        <span className="ks-docs-ic">
          <LifebuoyIcon size={16} aria-hidden="true" />
        </span>
        <div className="grid flex-1 gap-1">
          <h2 className="ks-docs-topic-title">{t("helpTitle")}</h2>
          <p className="ks-docs-note">{t("helpText")}</p>
        </div>
        <LinkButton
          href="https://billing.appbox.co/contact.php"
          external
          variant="secondary"
          size="sm"
          icon={EnvelopeSimpleIcon}
        >
          {t("contact")}
        </LinkButton>
      </section>
    </div>
  )
}
