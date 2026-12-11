"use client"

import { useState } from "react"
import { useFormatter } from "next-intl"
import Image from "next/image"
import { cn } from "@cloudflare/kumo"
import { ClockIcon } from "@phosphor-icons/react"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import type { ListedPost } from "./blog-data"

const COPY = {
  readTime: (minutes: number) => `${minutes} min read`
} as const

/** "October 22, 2026", in the page's language, set small in capitals. */
export function PostDate({ date }: { date: string }) {
  const format = useFormatter()
  return (
    <time dateTime={date} className="ks-blog-date">
      {format.dateTime(new Date(date), {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
      })}
    </time>
  )
}

/** Who wrote the post and how long it takes to read. */
export function PostByline({
  post,
  children
}: {
  post: Pick<ListedPost, "author" | "readTime">
  /** More after the read time, such as a button. */
  children?: React.ReactNode
}) {
  return (
    <div className="ks-blog-by">
      <span className="flex items-center gap-2 text-kumo-default">
        {post.author.image && (
          <Image
            src={post.author.image}
            alt=""
            width={24}
            height={24}
            className="ks-blog-avatar"
          />
        )}
        {post.author.name}
      </span>
      <span className="ks-sep" aria-hidden="true" />
      <span className="flex items-center gap-1.5">
        <ClockIcon size={14} aria-hidden="true" />
        {COPY.readTime(post.readTime)}
      </span>
      {children}
    </div>
  )
}

/**
 * A post's picture. Some posts name one that doesn't exist, so one that
 * fails to load gives way to the Appbox mark (or, with `optional`, nothing).
 */
export function PostCover({
  src,
  optional = false,
  priority = false,
  className
}: {
  src: string | null
  optional?: boolean
  priority?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if ((!src || failed) && optional) return null
  return (
    <span className={cn("ks-blog-cover", className)}>
      {src && !failed ? (
        <Image
          src={src}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1200px) 600px, (min-width: 900px) 50vw, 100vw"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="ks-blog-brand">
          <span className="ks-blog-brand-mark" />
        </span>
      )}
    </span>
  )
}

/** Posts as open rows divided by hairlines: two columns, or three with `three`. */
export function PostRows({
  posts,
  three = false
}: {
  posts: ListedPost[]
  three?: boolean
}) {
  return (
    <ul className={cn("ks-blog-rows", three && "ks-blog-rows-3")}>
      {posts.map((post) => (
        <li key={post.slug} className="ks-blog-row">
          <PostDate date={post.date} />
          <h3 className="ks-blog-row-title">
            <Link href={kumoRoutes.blogPost(post.slug)} className="ks-blog-link">
              {post.title}
            </Link>
          </h3>
          <p className="ks-blog-excerpt">{post.excerpt}</p>
          <PostByline post={post} />
        </li>
      ))}
    </ul>
  )
}
