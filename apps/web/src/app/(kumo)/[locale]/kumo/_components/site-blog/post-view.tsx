/*
 * One post on the Kumo blog. A server component, so the MDX renders on the
 * server; the parts that react to the visitor are small client components.
 */
import Image from "next/image"
import { LinkButton } from "@cloudflare/kumo"
import { CaretRightIcon, GithubLogoIcon } from "@phosphor-icons/react/ssr"
import { Mdx } from "@/components/docs/mdx"
import { Link } from "@/i18n/routing"
import { TanstackQueryProvider } from "@/providers/query-provider"
import { kumoRoutes } from "../kumo-routes"
import { LongDate } from "../ui/long-date"
import type { ListedPost, PostView } from "./blog-data"
import { KudosButton } from "./kudos-button"
import { ClosingBand } from "../site/closing-band"
import { articleMdxComponents } from "../ui/article-mdx"
import { CopyButton } from "../ui/copy-button"
import { OnThisPage } from "../ui/on-this-page"
import { PostByline, PostCover, PostRows } from "./post-parts"
import { topicName } from "./topics"

const COPY = {
  blog: "Blog",
  breadcrumb: "Breadcrumb",
  topics: "Topics",
  github: "GitHub",
  more: "More from the blog",
  allPosts: "All posts",
  bandHeading: "Get your Appbox.",
  bandText: "Pick a plan and install your first app.",
  seePlans: "See plans",
  browseApps: "Browse apps"
} as const

/** The blog, filtered to one topic. */
const topicHref = (topic: string) =>
  `${kumoRoutes.blog}?category=${encodeURIComponent(topic)}`

export function SitePostView({
  post,
  source,
  sourceFilePath,
  topics,
  related,
  apps,
  icons
}: {
  post: PostView
  source: string
  sourceFilePath: string
  /** The post's topics that the blog can be filtered by. */
  topics: string[]
  related: ListedPost[]
  /** The catalogue, for links in the post to apps in the App Store. */
  apps: { id?: number; display_name: string }[]
  /** App name → icon file, for the closing band. */
  icons: Record<string, string>
}) {
  return (
    <>
      <section className="ks-cell ks-blog-top">
        <div className="ks-blog-head">
          <nav aria-label={COPY.breadcrumb} className="ks-crumbs">
            <Link href={kumoRoutes.blog}>{COPY.blog}</Link>
            {topics[0] && (
              <>
                <CaretRightIcon aria-hidden="true" size={12} />
                <Link href={topicHref(topics[0])}>{topicName(topics[0])}</Link>
              </>
            )}
          </nav>
          <LongDate date={post.date} />
          <h1 className="ks-blog-title">{post.title}</h1>
          <p className="ks-blog-sub">{post.excerpt}</p>
          <PostByline post={post}>
            <span className="ks-sep" aria-hidden="true" />
            <CopyButton />
          </PostByline>
        </div>
        <PostCover src={post.cover} optional priority />
      </section>

      <section className="ks-cell ks-app-body">
        <article className="ks-app-main ks-blog-article">
          <div className="ks-article">
            <Mdx
              source={source}
              sourceFilePath={sourceFilePath}
              components={articleMdxComponents(apps, { dropTitle: true })}
            />
          </div>
          <TanstackQueryProvider>
            <KudosButton slug={post.kudosSlug} />
          </TanstackQueryProvider>
        </article>
        {post.sections.length > 1 && (
          <aside className="ks-app-aside ks-blog-aside">
            <div className="ks-app-stick">
              <OnThisPage sections={post.sections} />
            </div>
          </aside>
        )}
      </section>

      <section className="ks-cell ks-blog-end">
        {topics.length > 0 && (
          <div className="grid gap-3">
            <p className="ks-mono">{COPY.topics}</p>
            <ul className="ks-blog-chips">
              {topics.map((topic) => (
                <li key={topic}>
                  <Link href={topicHref(topic)} className="ks-blog-chip">
                    {topicName(topic)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="ks-blog-author">
          {post.author.image && (
            <Image
              src={post.author.image}
              alt=""
              width={48}
              height={48}
              className="ks-blog-avatar"
            />
          )}
          <div className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-medium">{post.author.name}</span>
            {post.author.bio && (
              <span className="text-kumo-subtle">{post.author.bio}</span>
            )}
          </div>
          {post.author.github && (
            <LinkButton
              href={`https://github.com/${post.author.github}`}
              external
              variant="secondary"
              icon={<GithubLogoIcon />}
            >
              {COPY.github}
            </LinkButton>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="ks-cell">
          <div className="ks-blog-related-head">
            <h2 className="ks-app-row-title">{COPY.more}</h2>
            <LinkButton href={kumoRoutes.blog} variant="ghost" size="sm">
              {COPY.allPosts}
            </LinkButton>
          </div>
          <PostRows posts={related} three />
        </section>
      )}

      <ClosingBand
        icons={icons}
        heading={COPY.bandHeading}
        text={COPY.bandText}
        actions={
          <>
            <Link className="ks-btn-white" href={kumoRoutes.plans}>
              {COPY.seePlans}
            </Link>
            <Link className="ks-btn-clear" href={kumoRoutes.apps}>
              {COPY.browseApps}
            </Link>
          </>
        }
      />
    </>
  )
}
