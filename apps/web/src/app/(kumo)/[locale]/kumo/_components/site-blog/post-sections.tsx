"use client"

import { useEffect, useState } from "react"

const COPY = {
  title: "On this page"
} as const

/** "On this page": the post's sections, the one being read marked. */
export function PostSections({
  sections
}: {
  sections: { title: string; url: string }[]
}) {
  const [current, setCurrent] = useState(sections[0]?.url)

  useEffect(() => {
    const idOf = (url: string) => decodeURIComponent(url.slice(1))
    const inView = new Map<string, boolean>()
    // A section counts as read once its heading is in the top third of the window.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inView.set(entry.target.id, entry.isIntersecting)
        }
        const top = sections.find((section) => inView.get(idOf(section.url)))
        if (top) setCurrent(top.url)
      },
      { rootMargin: "0px 0px -66% 0px" }
    )
    for (const section of sections) {
      const heading = document.getElementById(idOf(section.url))
      if (heading) observer.observe(heading)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label={COPY.title} className="ks-blog-sections">
      <p className="ks-blog-date">{COPY.title}</p>
      <ol>
        {sections.map((section) => (
          <li key={section.url}>
            <a
              href={section.url}
              aria-current={section.url === current ? "location" : undefined}
            >
              {section.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
