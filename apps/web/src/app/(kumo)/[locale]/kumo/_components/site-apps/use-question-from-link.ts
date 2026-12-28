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
    document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" })

    // Not the router: asking for the page again would count a second visit.
    const url = new URL(window.location.href)
    url.searchParams.delete("faq")
    url.hash = "faq"
    window.history.replaceState(null, "", url)
  }, [id])
}
