import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getApps } from "@/api/appbox/apps"
import { getPathname } from "@/i18n/routing"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../../_components/kumo-routes"
import {
  getPost,
  getPosts,
  relatedPosts,
  topicsOf
} from "../../../_components/site-blog/blog-data"
import { SitePostView } from "../../../_components/site-blog/post-view"
import { appIcons } from "../../../_components/site-home/catalogue"
import { pageMetadata } from "../../../_components/site/page-metadata"

const RELATED_LIMIT = 3

interface KumoBlogPostPageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateMetadata({
  params
}: KumoBlogPostPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const post = await getPost(locale, slug)
  if (!post) return {}
  const { view } = post
  return pageMetadata({
    locale,
    path: kumoRoutes.blogPost(view.slug),
    title: `${view.title} · Appbox Blog`,
    description: view.excerpt,
    keywords: view.topics,
    image: {
      // Without a cover, the picture generated from the title.
      url: absoluteUrl(
        view.cover || getPathname({ locale, href: `/blog/og/${view.slug}` })
      ),
      alt: view.title
    },
    article: { publishedTime: view.date, author: view.author.name }
  })
}

/** One post: its text, what it's about, who wrote it and what to read next. */
export default async function KumoBlogPostPage({
  params
}: KumoBlogPostPageProps) {
  const { locale, slug } = await params
  const post = await getPost(locale, slug)
  if (!post) notFound()

  const posts = getPosts(locale)
  const apps = await getApps(true)
  const topics = new Set(topicsOf(posts).map((topic) => topic.value))
  const { view } = post

  // What search engines read: the post and where it sits.
  const pageUrl = absoluteUrl(kumoRoutes.blogPost(view.slug))
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: view.title,
        description: view.excerpt,
        keywords: view.topics,
        datePublished: view.date,
        url: pageUrl,
        mainEntityOfPage: pageUrl,
        author: { "@type": "Person", name: view.author.name },
        publisher: { "@type": "Organization", name: "Appbox" },
        ...(view.cover && { image: absoluteUrl(view.cover) })
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Blog",
            item: absoluteUrl(kumoRoutes.blog)
          },
          {
            "@type": "ListItem",
            position: 2,
            name: view.title,
            item: pageUrl
          }
        ]
      }
    ]
  }

  return (
    <>
      <script
        type="application/ld+json"
        // Escaped, so text in the data can't close the script element.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c")
        }}
      />
      <SitePostView
        post={view}
        source={post.source}
        sourceFilePath={post.sourceFilePath}
        topics={view.topics.filter((topic) => topics.has(topic))}
        related={relatedPosts(view.slug, posts, RELATED_LIMIT)}
        apps={apps}
        icons={appIcons(apps)}
      />
    </>
  )
}
