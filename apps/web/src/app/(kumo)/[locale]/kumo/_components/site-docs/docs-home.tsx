"use client"

import { Button, Empty, LinkButton } from "@cloudflare/kumo"
import {
  ArrowRightIcon,
  BookOpenIcon,
  ChatCircleTextIcon,
  CodeIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  GlobeIcon,
  LifebuoyIcon,
  LightningIcon,
  NetworkIcon,
  RobotIcon,
  SnowflakeIcon,
  SquaresFourIcon,
  StorefrontIcon,
  TerminalWindowIcon,
  UsersThreeIcon,
  type Icon
} from "@phosphor-icons/react"
import { siteConfig } from "@/config/site"
import { Link } from "@/i18n/routing"
import { FilterSearchField, useFilterQuery } from "../appstore/app-filter-bar"
import { useAppStoreFilters } from "../appstore/use-app-store-filters"
import { kumoRoutes } from "../kumo-routes"
import { EMPTY_IN_CARD } from "../shared"
import { AppIcon } from "../ui/app-icon"
import { FilterBar } from "../ui/filter-bar"
import { LongDate } from "../ui/long-date"
import type { DocLink, DocSection } from "./docs-data"

const COPY = {
  title: "Docs",
  tagline: "How to use Appbox, its apps and its API.",
  search: "Search the docs, such as custom domains",
  found: (count: number) => `We found ${count} page${count === 1 ? "" : "s"}`,
  emptyTitle: "No pages match your search",
  emptyText: "Try other words, or browse the topics.",
  clearSearch: "Clear search",
  tasks: "Popular tasks",
  guides: "App guides",
  catalogue: "Browse the catalogue",
  topics: "Docs by topic",
  recent: "Recently updated",
  helpTitle: "Can't find what you need?",
  helpText: "Ask the Appbox team, or start a discussion on GitHub.",
  contact: "Contact us",
  discussion: "Start a discussion"
} as const

/** Tasks people come to the docs for, each answered by one page. */
const TASKS: { path: string; icon: Icon; title: string }[] = [
  { path: "platform/custom-domains", icon: GlobeIcon, title: "Put an app on your own domain" },
  { path: "platform/app-boost", icon: LightningIcon, title: "Give an app more memory and CPU" },
  { path: "platform/app-freeze", icon: SnowflakeIcon, title: "Pause an app and get its slots back" },
  { path: "platform/dedicated-ipv4", icon: NetworkIcon, title: "Give an Appbox its own IPv4 address" },
  { path: "developer-api", icon: CodeIcon, title: "Automate your account with the API" },
  { path: "developer-api/mcp", icon: RobotIcon, title: "Manage Appbox from Claude or ChatGPT" }
]

/** Guides to setting up an app, shown with the app's catalogue icon. */
const GUIDES: { path: string; app: string; title?: string }[] = [
  { path: "apps/nextcloud", app: "Nextcloud" },
  { path: "apps/openclaw-model-provider-setup", app: "OpenClaw" },
  { path: "apps/coolify-deploying-web-apps", app: "Coolify" },
  { path: "tutorials/mscp", app: "SFTPGo", title: "SFTPGo and mscp" }
]

const TOPICS: Record<string, { icon: Icon; text: string }> = {
  platform: {
    icon: SquaresFourIcon,
    text: "What every Appbox can do, and how to use it on your apps."
  },
  apps: {
    icon: StorefrontIcon,
    text: "Setting up apps from the catalogue once they're installed."
  },
  tutorials: {
    icon: TerminalWindowIcon,
    text: "Longer walkthroughs that use your Appbox with other tools."
  },
  "developer-api": {
    icon: CodeIcon,
    text: "Automate your account with API keys: their scopes and every endpoint."
  },
  contributing: {
    icon: UsersThreeIcon,
    text: "How the docs are written, and how to add a page."
  },
  mdx: {
    icon: FileTextIcon,
    text: "What a docs page can use: code blocks, components and frontmatter."
  }
}

/** Pages listed under "Recently updated". */
const RECENT = 5

function Badge({ icon: IconOf }: { icon: Icon }) {
  return (
    <span className="ks-docs-ic">
      <IconOf size={16} aria-hidden="true" />
    </span>
  )
}

/** Pages as rows: a label (a date or a section), the title and what it covers. */
function PageRows({
  pages,
  label
}: {
  pages: DocLink[]
  label: (page: DocLink) => React.ReactNode
}) {
  return (
    <ul className="ks-docs-rows">
      {pages.map((page) => (
        <li key={page.path}>
          <Link href={kumoRoutes.doc(page.path)}>
            {label(page)}
            <span className="grid gap-0.5">
              <span className="font-medium">{page.title}</span>
              <span className="ks-docs-note">{page.description}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * The docs overview: search, then popular tasks, app guides, every topic and
 * the pages changed most recently, after the best docs overviews (Vercel,
 * Linear, Railway, Render, Cloudflare). A search replaces it with results.
 */
export function SiteDocsHome({
  sections,
  icons
}: {
  sections: DocSection[]
  /** App name → icon file, for the app guides. */
  icons: Record<string, string>
}) {
  // The catalogue's URL filters; the docs use only the search, `q`.
  const { filters, setFilters } = useAppStoreFilters()
  const { query, changeQuery, clearQuery } = useFilterQuery(filters, setFilters)

  const pages = sections.flatMap((section) => section.pages)
  const byPath = new Map(pages.map((page) => [page.path, page]))
  const sectionOf = (page: DocLink) =>
    sections.find((section) => section.pages.includes(page))?.title ?? ""

  const search = filters.q.toLowerCase()
  const results = pages.filter((page) =>
    [page.title, page.description, sectionOf(page)]
      .join(" ")
      .toLowerCase()
      .includes(search)
  )
  const recent = pages
    .filter((page) => page.updated)
    .sort((a, b) => b.updated!.localeCompare(a.updated!))
    .slice(0, RECENT)
  const clear = () => {
    clearQuery()
    setFilters({ q: "" })
  }

  return (
    <div className="ks-docs-main ks-docs-home">
      <header className="ks-docs-home-head">
        <h1 className="ks-h1">
          {COPY.title}
          <span>{COPY.tagline}</span>
        </h1>
        <FilterBar>
          <FilterSearchField
            query={query}
            onQueryChange={changeQuery}
            label={COPY.search}
          />
        </FilterBar>
      </header>

      {search ? (
        <section className="ks-docs-block">
          {results.length > 0 ? (
            <>
              <p className="text-kumo-subtle" aria-live="polite">
                {COPY.found(results.length)}
              </p>
              <PageRows
                pages={results}
                label={(page) => <span className="ks-mono">{sectionOf(page)}</span>}
              />
            </>
          ) : (
            <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
              <Empty
                className={EMPTY_IN_CARD}
                icon={<BookOpenIcon size={40} />}
                title={COPY.emptyTitle}
                description={COPY.emptyText}
                contents={
                  <Button variant="secondary" onClick={clear}>
                    {COPY.clearSearch}
                  </Button>
                }
              />
            </div>
          )}
        </section>
      ) : (
        <>
          <section className="ks-docs-block">
            <h2 className="ks-docs-h2">{COPY.tasks}</h2>
            <ul className="ks-docs-tasks">
              {TASKS.filter((task) => byPath.has(task.path)).map((task) => {
                const page = byPath.get(task.path)!
                return (
                  <li key={task.path}>
                    <Link href={kumoRoutes.doc(task.path)} className="ks-docs-card">
                      <Badge icon={task.icon} />
                      <span className="grid gap-1">
                        <span className="font-medium">{task.title}</span>
                        <span className="ks-docs-note">
                          {[...new Set([page.title, sectionOf(page)])].join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="ks-docs-block">
            <div className="ks-docs-h2-row">
              <h2 className="ks-docs-h2">{COPY.guides}</h2>
              <Link href={kumoRoutes.apps} className="ks-docs-more">
                {COPY.catalogue}
                <ArrowRightIcon size={14} aria-hidden="true" />
              </Link>
            </div>
            <ul className="ks-docs-tiles">
              {GUIDES.filter((guide) => byPath.has(guide.path)).map((guide) => (
                <li key={guide.path}>
                  <Link href={kumoRoutes.doc(guide.path)} className="ks-docs-card">
                    <AppIcon
                      icon={icons[guide.app] ?? ""}
                      name={guide.app}
                      className="size-9 rounded-lg"
                    />
                    <span className="grid min-w-0 gap-0.5">
                      <span className="font-medium">
                        {guide.title ?? guide.app}
                      </span>
                      <span className="ks-docs-note line-clamp-2">
                        {byPath.get(guide.path)!.description}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="ks-docs-block">
            <h2 className="ks-docs-h2">{COPY.topics}</h2>
            <div className="ks-docs-topics">
              {sections.map((section) => (
                <div key={section.id} className="ks-docs-topic">
                  <div className="flex items-center gap-2.5">
                    <Badge icon={TOPICS[section.id]?.icon ?? BookOpenIcon} />
                    <h3 className="ks-docs-topic-title">{section.title}</h3>
                  </div>
                  {TOPICS[section.id] && (
                    <p className="ks-docs-note">{TOPICS[section.id].text}</p>
                  )}
                  <ul className="ks-docs-topic-links">
                    {section.pages.map((page) => (
                      <li key={page.path}>
                        <Link href={kumoRoutes.doc(page.path)}>{page.title}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {recent.length > 0 && (
            <section className="ks-docs-block">
              <h2 className="ks-docs-h2">{COPY.recent}</h2>
              <PageRows
                pages={recent}
                label={(page) => <LongDate date={page.updated!} />}
              />
            </section>
          )}

          <section className="ks-docs-block ks-docs-help">
            <Badge icon={LifebuoyIcon} />
            <div className="grid flex-1 gap-1">
              <h2 className="ks-docs-topic-title">{COPY.helpTitle}</h2>
              <p className="ks-docs-note">{COPY.helpText}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <LinkButton
                href="https://billing.appbox.co/contact.php"
                external
                variant="secondary"
                size="sm"
                icon={EnvelopeSimpleIcon}
              >
                {COPY.contact}
              </LinkButton>
              <LinkButton
                href={`${siteConfig.links.github.url}/discussions/new/choose`}
                external
                variant="secondary"
                size="sm"
                icon={ChatCircleTextIcon}
              >
                {COPY.discussion}
              </LinkButton>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
