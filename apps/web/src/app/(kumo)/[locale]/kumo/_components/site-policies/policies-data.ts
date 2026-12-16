/*
 * The policies for the Kumo pages, read from apps/content/policies on the
 * server, in the visitor's language where a policy has been translated.
 */
import { routing } from "@/i18n/routing-config"
import { getAllPolicies, type Policy } from "@/lib/content"
import { articleSections } from "../ui/article-sections"

/** A policy as the sidebar and the overview list it. */
export interface PolicyLink {
  /** Its name in the address, such as "refund-policy". */
  slug: string
  title: string
  description: string
  /** When it last changed for readers (frontmatter `updated`), if known. */
  updated?: string
}

export interface PolicyGroup {
  title: string
  policies: PolicyLink[]
}

/** The policies by topic, in the order a reader needs them. */
const GROUPS = [
  {
    title: "Using Appbox",
    slugs: [
      "terms-of-service",
      "service-level-agreement",
      "refund-policy",
      "affiliate-policy"
    ]
  },
  {
    title: "Privacy and data",
    slugs: [
      "global-privacy-practices",
      "data-handling-policy",
      "subprocessors-and-cookies-policy",
      "sensitive-data-removal-policy"
    ]
  },
  {
    title: "Security and abuse",
    slugs: [
      "incident-response-and-security-policy",
      "password-policy",
      "bug-bounty-program",
      "content-abuse-policy"
    ]
  }
]

/** A policy added to the content but not to a group above still shows. */
const MORE = "More policies"

/** "en/refund-policy" is in "en", named "refund-policy". */
function split(policy: Policy) {
  const [locale, ...rest] = policy.slugAsParams.split("/")
  return { locale, slug: rest.join("/") }
}

/** Every policy, in the visitor's language or else in English. */
function policiesIn(locale: string) {
  const all = getAllPolicies()
  const translated = new Map(
    all
      .filter((policy) => split(policy).locale === locale)
      .map((policy) => [split(policy).slug, policy])
  )
  // A translation follows its English policy, so it shows that policy's date
  // until it has one of its own.
  return all
    .filter((policy) => split(policy).locale === routing.defaultLocale)
    .map((policy) => {
      const translation = translated.get(split(policy).slug)
      return translation
        ? { ...translation, updated: translation.updated ?? policy.updated }
        : policy
    })
}

const linkTo = (policy: Policy): PolicyLink => ({
  slug: split(policy).slug,
  title: policy.title,
  description: policy.description,
  updated: policy.updated
})

/** The policies by topic. */
export function policyGroups(locale: string): PolicyGroup[] {
  const policies = new Map(
    policiesIn(locale).map((policy) => [split(policy).slug, linkTo(policy)])
  )
  const grouped = new Set(GROUPS.flatMap((group) => group.slugs))
  const groups = GROUPS.map((group) => ({
    title: group.title,
    policies: group.slugs.flatMap((slug) => policies.get(slug) ?? [])
  }))
  const more = [...policies.values()]
    .filter((policy) => !grouped.has(policy.slug))
    .sort((a, b) => a.title.localeCompare(b.title))
  return [...groups, { title: MORE, policies: more }].filter(
    (group) => group.policies.length > 0
  )
}

/** One policy: what the page shows around its text, and the text's source. */
export async function getPolicy(locale: string, slug: string) {
  const policy = policiesIn(locale).find((item) => split(item).slug === slug)
  if (!policy) return null

  const group = policyGroups(locale).find((item) =>
    item.policies.some((link) => link.slug === slug)
  )!

  return {
    policy: linkTo(policy),
    group: group.title,
    headings: policy.toc ? await articleSections(policy.body.raw) : [],
    source: policy.body.raw,
    sourceFilePath: policy._raw.sourceFilePath
  }
}
