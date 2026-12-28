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
  /** A message key in `kumo.policies`. */
  title: string
  policies: PolicyLink[]
}

/** The policies by topic, in the order a reader needs them. */
const GROUPS = [
  {
    title: "groupUsing",
    slugs: [
      "terms-of-service",
      "service-level-agreement",
      "refund-policy",
      "affiliate-policy"
    ]
  },
  {
    title: "groupPrivacy",
    slugs: [
      "global-privacy-practices",
      "data-handling-policy",
      "subprocessors-and-cookies-policy",
      "sensitive-data-removal-policy"
    ]
  },
  {
    title: "groupSecurity",
    slugs: [
      "incident-response-and-security-policy",
      "password-policy",
      "bug-bounty-program",
      "content-abuse-policy"
    ]
  }
]

/** A policy added to the content but not to a group above still shows. */
const MORE = "groupMore"

/** "en/refund-policy" is in "en", named "refund-policy". */
function split(policy: Policy) {
  const [locale, ...rest] = policy.slugAsParams.split("/")
  return { locale, slug: rest.join("/") }
}

/**
 * Every policy, in the visitor's language or else in English. A translation
 * shows only its own date: a legal page must not claim a change its text
 * doesn't have yet.
 */
function policiesIn(locale: string) {
  const all = getAllPolicies()
  const translated = new Map(
    all
      .filter((policy) => split(policy).locale === locale)
      .map((policy) => [split(policy).slug, policy])
  )
  return all
    .filter((policy) => split(policy).locale === routing.defaultLocale)
    .map((policy) => translated.get(split(policy).slug) ?? policy)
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
