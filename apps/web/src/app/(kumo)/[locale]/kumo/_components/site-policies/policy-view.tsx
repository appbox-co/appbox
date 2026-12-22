/*
 * One policy on Kumo. A server component, so the MDX renders on the server;
 * "On this page" is a small client component.
 */
import { getFormatter, getTranslations } from "next-intl/server"
import { CaretRightIcon, EnvelopeSimpleIcon } from "@phosphor-icons/react/ssr"
import { Mdx } from "@/components/docs/mdx"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { articleMdxComponents } from "../ui/article-mdx"
import { OnThisPage, type PageSection } from "../ui/on-this-page"
import type { PolicyLink } from "./policies-data"

export async function SitePolicyView({
  policy,
  group,
  headings,
  source,
  sourceFilePath
}: {
  policy: PolicyLink
  group: string
  headings: PageSection[]
  source: string
  sourceFilePath: string
}) {
  const t = await getTranslations("kumo.policies")
  const tCommon = await getTranslations("kumo.common")
  const tPolicies = await getTranslations("policies")
  const format = await getFormatter()

  return (
    <div className="ks-doc">
      <article className="ks-docs-main">
        <header className="ks-doc-head">
          <nav aria-label={tCommon("breadcrumb")} className="ks-crumbs">
            <Link href={kumoRoutes.policies}>{tPolicies("title")}</Link>
            <CaretRightIcon aria-hidden="true" size={12} />
            <span>{t(group)}</span>
          </nav>
          <h1 className="ks-doc-title">{policy.title}</h1>
          <p className="ks-doc-description">{policy.description}</p>
          {policy.updated && (
            <div className="ks-doc-meta">
              <time dateTime={policy.updated}>
                {t("updated", {
                  date: format.dateTime(new Date(policy.updated), {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC"
                  })
                })}
              </time>
            </div>
          )}
        </header>

        <div className="ks-article">
          {/* No policy links to an app, so no catalogue to look apps up in. */}
          <Mdx
            source={source}
            sourceFilePath={sourceFilePath}
            components={articleMdxComponents([])}
          />
        </div>
      </article>

      <aside className="ks-doc-aside">
        <div className="ks-doc-aside-in">
          {headings.length > 1 && <OnThisPage sections={headings} />}
          <div className="ks-doc-links">
            <a
              href="https://billing.appbox.co/contact.php"
              target="_blank"
              rel="noopener noreferrer"
            >
              <EnvelopeSimpleIcon size={14} aria-hidden="true" />
              {t("questionsContact")}
            </a>
          </div>
        </div>
      </aside>
    </div>
  )
}
