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
    const headings = sections.map((section) =>
      document.getElementById(decodeURIComponent(section.url.slice(1)))
    )
    let frame = 0
    // The section being read is the last one whose heading has reached the
    // top third of the window.
    const mark = () => {
      frame = 0
      const line = window.innerHeight / 3
      let index = 0
      headings.forEach((heading, i) => {
        if (heading && heading.getBoundingClientRect().top <= line) index = i
      })
      setCurrent(sections[index]?.url)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(mark)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
    }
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
