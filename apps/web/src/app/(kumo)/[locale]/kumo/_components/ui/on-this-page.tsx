"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

/** A heading the list links to; depth 3 sits under the section before it. */
export interface PageSection {
  title: string
  url: string
  depth?: 2 | 3
}

/** "On this page": an article's sections, the one being read marked. */
export function OnThisPage({ sections }: { sections: PageSection[] }) {
  const t = useTranslations("docs")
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
    <nav aria-label={t("on_this_page")} className="ks-on-this-page">
      <p className="ks-mono">{t("on_this_page")}</p>
      <ol>
        {sections.map((section) => (
          <li key={section.url} data-depth={section.depth}>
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
