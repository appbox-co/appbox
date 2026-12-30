"use client"

import { useEffect } from "react"
import { useSearchParams } from "next/navigation"

/**
 * A link such as `?faq=app_slots` opens that question and goes to it. The page
 * needs a QuestionBand with the id "faq" and question ids like "faq-app_slots".
 */
export function useQuestionFromLink() {
  const id = useSearchParams().get("faq")

  useEffect(() => {
    const question = document.getElementById(`faq-${id}`)
    if (!(question instanceof HTMLDetailsElement)) return
    question.open = true
    question.scrollIntoView({ behavior: "smooth" })

    // Not the router: that renders the page again, and the Reddit page counts a
    // visit each time it renders. The router's state stays in the history entry,
    // because Next.js ignores Back to an entry without it. The router itself
    // still has `faq` until the next navigation or section link.
    const url = new URL(window.location.href)
    url.searchParams.delete("faq")
    url.hash = "faq"
    window.history.replaceState(window.history.state, "", url)
  }, [id])
}
