import { Suspense } from "react"
import type { Metadata } from "next"
import { absoluteUrl } from "@/lib/utils"
import { kumoRoutes } from "../../_components/kumo-routes"
import { getPosts, topicsOf } from "../../_components/site-blog/blog-data"
import { SiteBlogView } from "../../_components/site-blog/blog-view"

const COPY = {
  title: "Blog · Appbox",
  description:
    "Launches, security notices, maintenance windows and guides to running apps on Appbox."
} as const

export const metadata: Metadata = {
  title: COPY.title,
  description: COPY.description
}

/** Every post, newest first, under the catalogue's search bar. */
export default async function KumoBlogPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const posts = getPosts((await params).locale)

  // What search engines read: the blog and its posts, newest first.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Appbox Blog",
    description: COPY.description,
    url: absoluteUrl(kumoRoutes.blog),
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      datePublished: post.date,
      url: absoluteUrl(kumoRoutes.blogPost(post.slug))
    }))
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
      {/* The view reads its filters from the URL. */}
      <Suspense>
        <SiteBlogView posts={posts} topics={topicsOf(posts)} />
      </Suspense>
    </>
  )
}
