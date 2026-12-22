/*
 * What the public app page shows, worked out from the app's public details.
 * A plain module: the page reads it on the server, the slider in the browser.
 */
import type { useTranslations } from "next-intl"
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
import { apiDate } from "../ui/api-date"

type Translate = ReturnType<typeof useTranslations<"kumo.appPage">>

/** The resources a version starts with, before any boost. 0 means no limit. */
export interface BaseResources {
  memory: number
  cpus: number
  slots: number
}

/** Newest first, so the first version is what's new. */
export function newestFirst<T extends { created_at: string }>(versions: T[]) {
  const time = (version: T) => apiDate(version.created_at).getTime() || 0
  return [...versions].sort((a, b) => time(b) - time(a))
}

export function blocksOf(app: AppDetails): MarketingBlock[] {
  return parseMarketingBlocks(app.marketing_content) ?? []
}

export function blocksOfType<T extends MarketingBlock["type"]>(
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

/** Every question from every FAQ block, in the order they were written. */
export function faqOf(blocks: MarketingBlock[]): FaqItem[] {
  return blocksOfType(blocks, "faq").flatMap((block) => block.items)
}

/** Versions newest first, and the one installs use unless you pick another. */
export function versionsOf(app: AppDetails) {
  const versions = newestFirst(app.versions ?? [])
  // The default is flagged on its version. The feed's `version` is a fallback
  // for data without the flag; it isn't always the newest.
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

export function gigabytes(value: number) {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} GB`
}

/** The line under Install: "1 app slot · minimum 4 GB memory · no CPU limit". */
export function requirementsLine(base: BaseResources, t: Translate) {
  const { memory, cpus, slots } = base
  const key =
    memory && cpus
      ? "requirementsBoth"
      : memory
        ? "requirementsMemory"
        : cpus
          ? "requirementsCpus"
          : "requirementsNone"
  return t(key, { slots, memory: gigabytes(memory), cpus })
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

/** The message that says what each field type asks for. */
const FIELD_KINDS: Record<string, string> = {
  password: "fieldPassword",
  email: "fieldEmail",
  number: "fieldNumber",
  selector: "fieldSelector",
  switch: "fieldSwitch",
  date: "fieldDate"
}

/** Field types the install form draws but nobody fills in. */
const UNFILLED = new Set(["hidden", "spacer", "staticText", "externalURL"])

export function settingRows(
  app: AppDetails,
  versionCount: number,
  current: AppVersion | undefined,
  t: Translate
): SettingRow[] {
  const rows: SettingRow[] = [
    { name: "Appbox", what: t("settingAppbox"), required: true }
  ]
  if (versionCount > 1 && current) {
    rows.push({
      name: t("settingVersion"),
      what: t("settingVersionWhat", {
        count: versionCount,
        version: current.version
      }),
      required: true
    })
  }
  rows.push({
    name: t("settingSubdomain"),
    what: t("settingSubdomainWhat", {
      address: `${app.subdomain || app.display_name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.mybox.appboxes.co`
    }),
    required: true
  })
  for (const field of Object.values(app.customFields ?? {})) {
    if (UNFILLED.has(field.type)) continue
    rows.push({
      name: field.label,
      what: t(FIELD_KINDS[field.type] ?? "fieldText"),
      required: (field.validate ?? []).some(
        (rule) =>
          rule === "required" ||
          (typeof rule === "object" && rule.name === "required")
      )
    })
  }
  return rows
}
