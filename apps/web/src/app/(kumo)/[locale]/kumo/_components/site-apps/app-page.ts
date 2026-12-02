/*
 * What the public app page shows, worked out from the app's public details.
 * A plain module: the page reads it on the server, the slider in the browser.
 */
import type { AppDetails, AppVersion } from "@/api/appbox/hooks/use-app-details"
import { parseMarketingBlocks } from "@/lib/marketing/marketing-content"
import type {
  ComparisonBlock,
  CtaBlock,
  FaqItem,
  FeatureItem,
  HeroBlock,
  MarketingBlock,
  MetaBlock
} from "@/types/marketing-blocks"

/**
 * Every plan boosts the same way today (the packages table): each boost slot
 * adds a tenth of the app's base memory and CPU, up to 8x. The public API
 * doesn't publish these, so they live here until it does.
 */
export const BOOST_STEP = 0.1
export const BOOST_CAP = 8
export const BOOST_MAX_SLOTS = Math.ceil((BOOST_CAP - 1) / BOOST_STEP)

/** The resources a version starts with, before any boost. 0 means no limit. */
export interface BaseResources {
  memory: number
  cpus: number
  slots: number
}

/** Newest first, so the first version is what's new. */
export function newestFirst<T extends { created_at: string }>(versions: T[]) {
  return [...versions].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
  )
}

export function blocksOf(app: AppDetails): MarketingBlock[] {
  return parseMarketingBlocks(app.marketing_content) ?? []
}

function blocksOfType<T extends MarketingBlock["type"]>(
  blocks: MarketingBlock[],
  type: T
) {
  return blocks.filter(
    (block): block is Extract<MarketingBlock, { type: T }> =>
      block.type === type
  )
}

export function metaOf(blocks: MarketingBlock[]): MetaBlock | undefined {
  return blocksOfType(blocks, "meta")[0]
}

export function heroOf(blocks: MarketingBlock[]): HeroBlock | undefined {
  return blocksOfType(blocks, "hero")[0]
}

export function ctaOf(blocks: MarketingBlock[]): CtaBlock | undefined {
  return blocksOfType(blocks, "cta")[0]
}

export function comparisonOf(
  blocks: MarketingBlock[]
): ComparisonBlock | undefined {
  return blocksOfType(blocks, "comparison")[0]
}

/** Every feature from every features block, as one list. */
export function featuresOf(blocks: MarketingBlock[]): FeatureItem[] {
  return blocksOfType(blocks, "features").flatMap((block) => block.items)
}

/** The FAQ, with any question about signing in or first steps first. */
export function faqOf(blocks: MarketingBlock[]): FaqItem[] {
  const firstSteps = /sign in|log in|first|after install|get started/i
  return blocksOfType(blocks, "faq")
    .flatMap((block) => block.items)
    .sort(
      (a, b) =>
        Number(firstSteps.test(b.question)) -
        Number(firstSteps.test(a.question))
    )
}

/** Versions newest first, and the one installs use unless you pick another. */
export function versionsOf(app: AppDetails) {
  const versions = newestFirst(app.versions ?? [])
  // The feed's `version` is the newest; the default is flagged on its version.
  const current =
    versions.find((version) => version.is_default === 1) ??
    versions.find((version) => version.version === app.version) ??
    versions[0]
  return { versions, current }
}

export function baseResources(
  app: AppDetails,
  version: AppVersion | undefined
): BaseResources {
  return {
    memory: Number(version?.memory ?? 0),
    cpus: Number(version?.cpus ?? 0),
    slots: Number(version?.app_slots ?? app.app_slots)
  }
}

export function slotCount(count: number) {
  return `${count} app slot${count === 1 ? "" : "s"}`
}

export function gigabytes(value: number) {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} GB`
}

/** The line under Install: "1 app slot · minimum 4 GB memory · no CPU limit". */
export function requirementsLine(base: BaseResources) {
  const { memory, cpus } = base
  const minimum =
    memory && cpus
      ? `minimum ${gigabytes(memory)} memory, ${cpus} CPUs`
      : memory
        ? `minimum ${gigabytes(memory)} memory · no CPU limit`
        : cpus
          ? `minimum ${cpus} CPUs · no memory limit`
          : "no memory or CPU limit"
  return `${slotCount(base.slots)} · ${minimum}`
}

/**
 * About keeps the description's prose. When a features panel follows, the
 * description's own lists and headings are left to it. Paragraphs are split
 * on blank lines, so each stays valid Markdown.
 */
export function aboutParagraphs(description: string, hasFeatures: boolean) {
  return description
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => !hasFeatures || !/^(#|[-*] |\d+\. )/.test(part))
}

/** A row of the "What settings do I need to fill in?" answer. */
export interface SettingRow {
  name: string
  what: string
  required: boolean
}

const FIELD_KINDS: Record<string, string> = {
  password: "A password you choose",
  email: "An email address",
  number: "A number",
  selector: "A choice from a list",
  switch: "On or off",
  date: "A date"
}

/** Field types the install form draws but nobody fills in. */
const UNFILLED = new Set(["hidden", "spacer", "staticText", "externalURL"])

export function settingRows(
  app: AppDetails,
  versionCount: number,
  current: AppVersion | undefined
): SettingRow[] {
  const rows: SettingRow[] = [
    { name: "Appbox", what: "The Appbox to install it on", required: true }
  ]
  if (versionCount > 1 && current) {
    rows.push({
      name: "Version",
      what: `One of ${versionCount}. ${current.version} unless you pick another.`,
      required: true
    })
  }
  rows.push({
    name: "Subdomain",
    what: `The start of its address, such as ${app.subdomain || app.display_name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.mybox.appboxes.co`,
    required: true
  })
  for (const field of Object.values(app.customFields ?? {})) {
    if (UNFILLED.has(field.type)) continue
    rows.push({
      name: field.label,
      what: FIELD_KINDS[field.type] ?? "Text",
      required: (field.validate ?? []).some(
        (rule) =>
          rule === "required" ||
          (typeof rule === "object" && rule.name === "required")
      )
    })
  }
  return rows
}
