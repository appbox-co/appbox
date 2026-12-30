import { useSearchParams } from "next/navigation"

/**
 * The query that tells one page view from another. `faq` only opens a question
 * on the page, which then takes it out of the address.
 */
export function usePageViewQuery() {
  const query = new URLSearchParams(useSearchParams())
  query.delete("faq")
  // A string, because Next.js makes a new object when only the hash changes.
  return query.toString()
}
