/*
 * One docs page on Kumo. A server component, so the MDX renders on the
 * server; "On this page" and the copy button are small client components.
 */
import { getFormatter, getTranslations } from "next-intl/server"
import {
  CaretRightIcon,
  ChatCircleTextIcon,
  PencilSimpleIcon
} from "@phosphor-icons/react/ssr"
import { Mdx } from "@/components/docs/mdx"
import { siteConfig } from "@/config/site"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { articleMdxComponents } from "../ui/article-mdx"
import { CopyButton } from "../ui/copy-button"
import { OnThisPage, type PageSection } from "../ui/on-this-page"
import type { DocLink } from "./docs-data"

export async function SiteDocView({
  page,
  section,
  headings,
  previous,
  next,
  source,
  sourceFilePath,
  markdown,
  apps
}: {
  page: DocLink
  section: { id: string; title: string }
  headings: PageSection[]
  previous: DocLink | null
  next: DocLink | null
  source: string
  sourceFilePath: string
  markdown: string
  /** The catalogue, for links in the page to apps in the App Store. */
  apps: { id?: number; display_name: string }[]
}) {
  const t = await getTranslations("kumo.docs")
  const tCommon = await getTranslations("kumo.common")
  const tDocs = await getTranslations("docs")
  const format = await getFormatter()
  const github = siteConfig.links.github.url

  return (
    <div className="ks-doc">
      <article className="ks-docs-main">
        <header className="ks-doc-head">
          <nav aria-label={tCommon("breadcrumb")} className="ks-crumbs">
            <Link href={kumoRoutes.docs}>{tDocs("docs")}</Link>
            <CaretRightIcon aria-hidden="true" size={12} />
            <span>{section.title}</span>
          </nav>
          <h1 className="ks-doc-title">{page.title}</h1>
          <p className="ks-doc-description">{page.description}</p>
          <div className="ks-doc-meta">
            {page.updated && (
              <>
                <time dateTime={page.updated}>
                  {t("updated", {
                    date: format.dateTime(new Date(page.updated), {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC"
                    })
                  })}
                </time>
                <span className="ks-sep" aria-hidden="true" />
              </>
            )}
            <CopyButton markdown={markdown} />
          </div>
        </header>

        <div className="ks-article">
          <Mdx
            source={source}
            sourceFilePath={sourceFilePath}
            components={articleMdxComponents(apps)}
          />
        </div>

        {(previous || next) && (
          <nav aria-label={t("pager")} className="ks-doc-pager">
            {previous && (
              <Link href={kumoRoutes.doc(previous.path)}>
                <span>{t("previous")}</span>
                <strong>{previous.title}</strong>
              </Link>
            )}
            {next && (
              <Link href={kumoRoutes.doc(next.path)} className="ks-doc-next">
                <span>{t("next")}</span>
                <strong>{next.title}</strong>
              </Link>
            )}
          </nav>
        )}
      </article>

      <aside className="ks-doc-aside">
        <div className="ks-doc-aside-in">
          {headings.length > 1 && <OnThisPage sections={headings} />}
          <div className="ks-doc-links">
            <a
              href={`${github}/edit/main/apps/content/${sourceFilePath}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <PencilSimpleIcon size={14} aria-hidden="true" />
              {t("edit")}
            </a>
            <a
              href={`${github}/discussions/new/choose`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ChatCircleTextIcon size={14} aria-hidden="true" />
              {t("discussion")}
            </a>
          </div>
        </div>
      </aside>
    </div>
  )
}
