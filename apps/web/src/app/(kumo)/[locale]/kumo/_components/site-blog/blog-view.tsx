"use client"

import { useState } from "react"
import { Button, Empty, LinkButton } from "@cloudflare/kumo"
import { NewspaperIcon, RssSimpleIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { AppFilterBar, useFilterQuery } from "../appstore/app-filter-bar"
import { useAppStoreFilters } from "../appstore/use-app-store-filters"
import { kumoRoutes } from "../kumo-routes"
import { LongDate } from "../ui/long-date"
import { EMPTY_IN_CARD } from "../shared"
import type { ListedPost } from "./blog-data"
import { PostByline, PostCover, PostRows } from "./post-parts"
import { topicName } from "./topics"

const COPY = {
  title: "Blog",
  tagline: "What's new at Appbox.",
  lead: "Launches, security notices, maintenance windows and guides to running apps on Appbox.",
  rss: "RSS feed",
  search: "Search posts, such as Plex",
  topic: "Topic",
  allTopics: "All topics",
  found: (count: number) => `We found ${count} post${count === 1 ? "" : "s"}`,
  clearFilters: "Clear filters",
  loadMore: "Load more",
  emptyTitle: "No posts match your search",
  emptyText: "Try another search, or clear the filters."
} as const

/** Posts listed before "Load more", and how many more each press shows. */
const PAGE_SIZE = 12

/** The newest post, large, with its picture. */
function Newest({ post }: { post: ListedPost }) {
  return (
    <section className="ks-cell ks-blog-newest">
      <div className="ks-blog-newest-text">
        <LongDate date={post.date} />
        <h2 className="ks-blog-newest-title">
          <Link href={kumoRoutes.blogPost(post.slug)} className="ks-blog-link">
            {post.title}
          </Link>
        </h2>
        <p className="ks-blog-excerpt">{post.excerpt}</p>
        <PostByline post={post} />
      </div>
      <PostCover src={post.cover} priority />
    </section>
  )
}

/**
 * The blog: the catalogue's search bar (search and topic), the newest post
 * large, then the rest as rows divided by hairlines, as on Cloudflare's blog.
 * Filters live in the URL, with the catalogue's parameter names.
 */
export function SiteBlogView({
  posts,
  topics
}: {
  posts: ListedPost[]
  topics: { value: string; label: string; count: number }[]
}) {
  const { filters, setFilters, resetFilters } = useAppStoreFilters()
  const { query, changeQuery, clearQuery } = useFilterQuery(filters, setFilters)
  const [shown, setShown] = useState(PAGE_SIZE)

  const reset = () => {
    clearQuery()
    resetFilters()
  }

  const filtered = filters.q !== "" || filters.category !== undefined
  const search = filters.q.toLowerCase()
  const results = posts.filter(
    (post) =>
      (!filters.category || post.topics.includes(filters.category)) &&
      (!search ||
        [post.title, post.excerpt, ...post.topics.map(topicName)]
          .join(" ")
          .toLowerCase()
          .includes(search))
  )
  // Unfiltered, the newest post leads on its own and the list starts after it.
  const [newest, ...rest] = results
  const list = filtered ? results : rest

  return (
    <>
      <section className="ks-cell">
        <div className="ks-apps-hero">
          <h1 className="ks-h1">
            {COPY.title}
            <span>{COPY.tagline}</span>
          </h1>
          <p className="ks-lead text-kumo-subtle">{COPY.lead}</p>
          <LinkButton
            href="/feed/blog.xml"
            variant="secondary"
            icon={RssSimpleIcon}
          >
            {COPY.rss}
          </LinkButton>
        </div>
        <div className="ks-apps-search grid gap-3">
          <AppFilterBar
            query={query}
            onQueryChange={changeQuery}
            filters={filters}
            onFiltersChange={setFilters}
            categories={topics}
            categoryLabels={{ name: COPY.topic, all: COPY.allTopics }}
            slotOptions={[]}
            sortOptions={[]}
            searchLabel={COPY.search}
          />
          {filtered && (
            <div className="flex min-h-6.5 items-center justify-between gap-3">
              <p className="text-kumo-subtle" aria-live="polite">
                {COPY.found(results.length)}
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                {COPY.clearFilters}
              </Button>
            </div>
          )}
        </div>
      </section>

      {!filtered && newest && <Newest post={newest} />}

      {results.length > 0 ? (
        list.length > 0 && (
          <section className="ks-cell">
            <PostRows posts={list.slice(0, shown)} />
            {list.length > shown && (
              <div className="ks-blog-more">
                <Button
                  variant="secondary"
                  onClick={() => setShown(shown + PAGE_SIZE)}
                >
                  {COPY.loadMore}
                </Button>
              </div>
            )}
          </section>
        )
      ) : (
        <section className="ks-cell ks-apps-sec">
          <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
            <Empty
              className={EMPTY_IN_CARD}
              icon={<NewspaperIcon size={40} />}
              title={COPY.emptyTitle}
              description={COPY.emptyText}
              contents={
                <Button variant="secondary" onClick={reset}>
                  {COPY.clearFilters}
                </Button>
              }
            />
          </div>
        </section>
      )}
    </>
  )
}
