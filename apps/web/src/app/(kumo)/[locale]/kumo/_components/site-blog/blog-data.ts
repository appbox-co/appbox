/*
 * The blog's posts for the Kumo pages, read from apps/content/blog on the
 * server, in the visitor's language where a post has been translated.
 */
import fs from "node:fs"
import path from "node:path"
import { routing } from "@/i18n/routing-config"
import { getAllBlogs, type Blog } from "@/lib/content"
import { getTableOfContents } from "@/lib/opendocs/utils/toc"
import { topicName } from "./topics"

/** A post as the lists show it. */
export interface ListedPost {
  slug: string
  title: string
  excerpt: string
  date: string
  readTime: number
  /** The post's topics, as tag ids. */
  topics: string[]
  /** Its picture, or null when it has none. */
  cover: string | null
  author: { name: string; image?: string }
}

/** A post and what its page shows besides the text. */
export interface PostView extends ListedPost {
  /** Kudos are counted per language, by this slug ("en/<slug>"). */
  kudosSlug: string
  /** The post's sections, for "On this page". */
  sections: { title: string; url: string }[]
  author: ListedPost["author"] & { bio?: string; github?: string }
}

/** "en/launch-week" is in "en", and is "launch-week" in every language. */
function split(post: Blog) {
  const [locale, ...rest] = post.slugAsParams.split("/")
  return { locale, slug: rest.join("/") }
}

/** The post's title again, as the first line of its text. */
const LEADING_TITLE = /^\s*#\s/

/** The social images in public/blog-og, read once. */
let socialImages: Set<string> | undefined
function isSocialImage(file: string) {
  if (!socialImages) {
    try {
      socialImages = new Set(
        fs.readdirSync(path.join(process.cwd(), "public/blog-og"))
      )
    } catch {
      socialImages = new Set()
    }
  }
  return socialImages.has(file)
}

/**
 * The picture a post names in its frontmatter (og_image), or null when that
 * file doesn't exist. Most posts name one of their own images, which the
 * post shows from /blog-images; a few name a social image in /blog-og; some
 * name a file that is in neither (project #7 has the item).
 */
function coverOf(post: Blog) {
  if (!post.og_image) return null
  const own = `/blog-images/${post.og_image}`
  if (post.body.raw.includes(own)) return own
  return isSocialImage(post.og_image) ? `/blog-og/${post.og_image}` : null
}

function listed(post: Blog): ListedPost {
  return {
    slug: split(post).slug,
    title: post.title,
    excerpt: post.excerpt,
    date: post.date,
    readTime: post.readTimeInMinutes,
    topics: post.tags,
    cover: coverOf(post),
    author: { name: post.author.name ?? "", image: post.author.image }
  }
}

/** Every post, newest first, in the visitor's language or else in English. */
function postsIn(locale: string) {
  const all = getAllBlogs()
  const translated = new Map(
    all
      .filter((post) => split(post).locale === locale)
      .map((post) => [split(post).slug, post])
  )
  return all
    .filter((post) => split(post).locale === routing.defaultLocale)
    .map((post) => translated.get(split(post).slug) ?? post)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function getPosts(locale: string): ListedPost[] {
  return postsIn(locale).map(listed)
}

/**
 * The topics worth filtering by: tags that some posts have and others don't.
 * A tag on every post ("appbox") or on one only narrows nothing.
 */
export function topicsOf(posts: ListedPost[]) {
  const counts = new Map<string, number>()
  for (const post of posts) {
    for (const tag of post.topics) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts]
    .filter(([, count]) => count > 1 && count < posts.length)
    .sort(([a, x], [b, y]) => y - x || topicName(a).localeCompare(topicName(b)))
    .map(([tag, count]) => ({ value: tag, label: topicName(tag), count }))
}

/** The posts that share the most topics with this one, newest first. */
export function relatedPosts(slug: string, posts: ListedPost[], limit: number) {
  const post = posts.find((item) => item.slug === slug)
  if (!post) return []
  const shared = (other: ListedPost) =>
    other.topics.filter((tag) => post.topics.includes(tag)).length
  return posts
    .filter((other) => other.slug !== slug)
    .sort((a, b) => shared(b) - shared(a) || b.date.localeCompare(a.date))
    .slice(0, limit)
}

/** The post with its sections; the source goes to <Mdx> as it is. */
export async function getPost(locale: string, slug: string) {
  const post = postsIn(locale).find((item) => split(item).slug === slug)
  if (!post) return null

  // Almost every post opens with its title as a heading, which the page
  // already shows, so the sections are the headings under it.
  const toc = await getTableOfContents(post.body.raw)
  const top = toc.items ?? []
  const sections = (LEADING_TITLE.test(post.body.raw) ? (top[0]?.items ?? []) : top)
    .filter((item) => item.title && item.url)
    .map((item) => ({ title: item.title, url: item.url }))

  const view: PostView = {
    ...listed(post),
    kudosSlug: post.slugAsParams,
    sections,
    author: {
      name: post.author.name ?? "",
      image: post.author.image,
      bio: post.author.bio,
      github: post.author.social?.github
    }
  }
  return {
    view,
    source: post.body.raw,
    sourceFilePath: post._raw.sourceFilePath
  }
}
