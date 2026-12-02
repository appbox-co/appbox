"use client"

import { useState, type ReactNode } from "react"
import { useLocale } from "next-intl"
import {
  Badge,
  Button,
  Link as KumoLink,
  Pagination,
  Table
} from "@cloudflare/kumo"
import {
  BookOpenIcon,
  CaretDownIcon,
  CaretRightIcon,
  CloudIcon,
  CodeIcon,
  CpuIcon,
  CursorClickIcon,
  DatabaseIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  FileIcon,
  GearSixIcon,
  GlobeIcon,
  HardDriveIcon,
  HardDrivesIcon,
  HeadphonesIcon,
  HeartIcon,
  KeyIcon,
  LightningIcon,
  LockIcon,
  MonitorIcon,
  NetworkIcon,
  PaletteIcon,
  PlugIcon,
  RocketIcon,
  ShieldCheckIcon,
  SquaresFourIcon,
  StackIcon,
  StarIcon,
  TerminalWindowIcon,
  ThumbsUpIcon,
  UploadSimpleIcon,
  UsersIcon,
  VideoCameraIcon,
  type Icon
} from "@phosphor-icons/react"
import type { AppDetails, AppVersion } from "@/api/appbox/hooks/use-app-details"
import { Link, useRouter } from "@/i18n/routing"
import type {
  ComparisonBlock,
  FaqItem,
  FeatureItem
} from "@/types/marketing-blocks"
import { AppScreenshots } from "../appstore/app-screenshots"
import { ShelfCard } from "../appstore/app-store-cards"
import { Section } from "../appstore/app-store-discover"
import { Markdown } from "../appstore/markdown"
import { extractScreenshots } from "../appstore/screenshot-data"
import { kumoRoutes } from "../kumo-routes"
import { ClosingBand } from "../site/closing-band"
import { AppIcon } from "../ui/app-icon"
import { DetailRow } from "../ui/detail-row"
import { Panel } from "../ui/panel"
import { InstallButton } from "./app-install"
import {
  aboutParagraphs,
  baseResources,
  blocksOf,
  comparisonOf,
  ctaOf,
  faqOf,
  featuresOf,
  gigabytes,
  heroOf,
  requirementsLine,
  settingRows,
  versionsOf,
  type SettingRow
} from "./app-page"
import { ResourcesPanel } from "./app-resources"
import type { AlternativeLink, CatalogueApp } from "./catalogue-data"
import { SiteAppLinks } from "./site-app-links"

const COPY = {
  apps: "Apps",
  breadcrumb: "Breadcrumb",
  rating: (score: number) => `Rating ${score}: upvotes minus downvotes`,
  alternativeTo: "Alternative to",
  andMore: (count: number) => ` and ${count} more`,
  about: (name: string) => `${name} hosting on Appbox`,
  readMore: "Read more",
  features: "Features",
  showFeatures: (count: number) => `Show all ${count} features`,
  versions: "Versions",
  whatsNew: "What's new",
  noNotes: "No release notes for this version.",
  version: "Version",
  appSlots: "App slots",
  memory: "Memory",
  cpus: "CPUs",
  released: "Released",
  notes: "Notes",
  unlimited: "Unlimited",
  default: "Default",
  compareMore: "Compare more:",
  alternatives: (name: string) => `${name} alternatives`,
  faq: "Frequently asked questions",
  settingsQuestion: "What settings do I need to fill in?",
  settingsIntro:
    "The install form asks for these once you sign in. You can't install until the required ones are filled in.",
  setting: "Setting",
  whatItIs: "What it is",
  required: "Required",
  yes: "Yes",
  optional: "Optional",
  details: "Details",
  available: (count: number) => `${count} available`,
  minimumMemory: "Minimum memory",
  minimumCpus: "Minimum CPUs",
  cpu: "CPU",
  noLimit: "No limit",
  publisher: "Publisher",
  ratingLabel: "Rating",
  added: "Added",
  updated: "Updated",
  website: "Website",
  moreIn: (category: string) => `More in ${category}`,
  bandHeading: (name: string) => `Run ${name} on Appbox`,
  seePlans: "See plans"
} as const

const VERSIONS_PER_PAGE = 5
const FEATURES_SHOWN = 6
const PLANS = "/kumo#plans"

/** The feature icons the marketing data names, in Phosphor. */
const FEATURE_ICONS: Record<string, Icon> = {
  click: CursorClickIcon,
  cloud: CloudIcon,
  code: CodeIcon,
  cpu: CpuIcon,
  database: DatabaseIcon,
  docs: BookOpenIcon,
  download: DownloadSimpleIcon,
  file: FileIcon,
  globe: GlobeIcon,
  hard_drive: HardDriveIcon,
  headphones: HeadphonesIcon,
  heart: HeartIcon,
  key: KeyIcon,
  layers: StackIcon,
  lock: LockIcon,
  monitor: MonitorIcon,
  network: NetworkIcon,
  palette: PaletteIcon,
  plug: PlugIcon,
  rocket: RocketIcon,
  server: HardDrivesIcon,
  settings: GearSixIcon,
  shield: ShieldCheckIcon,
  smartphone: DeviceMobileIcon,
  star: StarIcon,
  terminal: TerminalWindowIcon,
  upload: UploadSimpleIcon,
  users: UsersIcon,
  video: VideoCameraIcon,
  zap: LightningIcon
}

function useDate() {
  const locale = useLocale()
  return (value: string) => {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return "—"
    return date.toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    })
  }
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

/** Shows more of a list or text when asked. */
function Fold({
  label,
  more,
  children
}: {
  label: string
  more: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {children}
      {open ? (
        more
      ) : (
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="-ms-2"
            onClick={() => setOpen(true)}
          >
            {label}
          </Button>
        </div>
      )}
    </>
  )
}

function Separator() {
  return <span className="ks-sep" aria-hidden="true" />
}

function FeatureList({ items }: { items: FeatureItem[] }) {
  const list = (features: FeatureItem[]) => (
    <ul className="ks-feats">
      {features.map((item) => {
        const FeatureIcon = FEATURE_ICONS[item.icon] ?? SquaresFourIcon
        return (
          <li key={item.title} className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-kumo-fill text-kumo-default">
              <FeatureIcon size={18} />
            </span>
            <div className="grid gap-0.5">
              <h3 className="font-medium">{item.title}</h3>
              <p className="line-clamp-2 text-kumo-subtle">
                {item.description}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
  if (items.length <= FEATURES_SHOWN) return list(items)
  return (
    <div className="grid gap-5">
      <Fold
        label={COPY.showFeatures(items.length)}
        more={list(items.slice(FEATURES_SHOWN))}
      >
        {list(items.slice(0, FEATURES_SHOWN))}
      </Fold>
    </div>
  )
}

function ReleaseNotes({ version }: { version: AppVersion }) {
  const formatDate = useDate()
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-[0.9em]">{version.version}</span>
        <span className="text-kumo-subtle">
          {formatDate(version.created_at)}
        </span>
      </div>
      <p>
        {version.changes || (
          <span className="text-kumo-subtle">{COPY.noNotes}</span>
        )}
      </p>
    </div>
  )
}

/** The latest notes, then every version you can install, newest first. */
function VersionsPanel({
  versions,
  current,
  fallbackSlots
}: {
  versions: AppVersion[]
  current: AppVersion | undefined
  fallbackSlots: number
}) {
  const formatDate = useDate()
  const [page, setPage] = useState(1)
  const [latest] = versions
  if (!latest) return null

  if (versions.length === 1) {
    return (
      <Panel title={COPY.whatsNew}>
        <ReleaseNotes version={latest} />
      </Panel>
    )
  }

  const limit = (value: number) => (value ? String(value) : COPY.unlimited)
  const rows = versions.slice(
    (page - 1) * VERSIONS_PER_PAGE,
    page * VERSIONS_PER_PAGE
  )

  return (
    <Panel title={COPY.versions} count={versions.length} flush>
      <div className="grid grid-cols-1">
        <div className="grid gap-1.5 border-b border-kumo-hairline px-5 py-4">
          <span className="font-medium">{COPY.whatsNew}</span>
          <ReleaseNotes version={latest} />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>{COPY.version}</Table.Head>
                <Table.Head>{COPY.appSlots}</Table.Head>
                <Table.Head className="hidden sm:table-cell">
                  {COPY.memory}
                </Table.Head>
                <Table.Head className="hidden sm:table-cell">
                  {COPY.cpus}
                </Table.Head>
                <Table.Head className="hidden md:table-cell">
                  {COPY.released}
                </Table.Head>
                <Table.Head className="hidden lg:table-cell">
                  {COPY.notes}
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((version) => (
                <Table.Row key={version.id}>
                  <Table.Cell className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-[0.9em] font-medium">
                        {version.version}
                      </span>
                      {version === current && (
                        <Badge variant="secondary">{COPY.default}</Badge>
                      )}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="tabular-nums">
                    {Number(version.app_slots) || fallbackSlots}
                  </Table.Cell>
                  <Table.Cell className="hidden tabular-nums sm:table-cell">
                    {version.memory
                      ? gigabytes(Number(version.memory))
                      : COPY.unlimited}
                  </Table.Cell>
                  <Table.Cell className="hidden tabular-nums sm:table-cell">
                    {limit(Number(version.cpus))}
                  </Table.Cell>
                  <Table.Cell className="hidden whitespace-nowrap text-kumo-subtle md:table-cell">
                    {formatDate(version.created_at)}
                  </Table.Cell>
                  <Table.Cell className="hidden text-kumo-subtle lg:table-cell">
                    {/* The latest notes are shown in full above. */}
                    <span className="line-clamp-2">
                      {version === latest ? "" : version.changes}
                    </span>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
        {versions.length > VERSIONS_PER_PAGE && (
          <div className="border-t border-kumo-hairline p-3">
            <Pagination
              page={page}
              setPage={setPage}
              perPage={VERSIONS_PER_PAGE}
              totalCount={versions.length}
              controls="simple"
            />
          </div>
        )}
      </div>
    </Panel>
  )
}

function ComparisonPanel({
  comparison,
  alternatives
}: {
  comparison: ComparisonBlock
  alternatives: AlternativeLink[]
}) {
  return (
    <Panel title={comparison.title ?? ""} flush>
      <div className="grid grid-cols-1">
        <div className="overflow-x-auto">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>
                  <span className="sr-only">Feature</span>
                </Table.Head>
                <Table.Head>{comparison.our_name}</Table.Head>
                <Table.Head>{comparison.other_name}</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {comparison.rows.map((row) => (
                <Table.Row key={row.feature}>
                  <Table.Cell className="font-medium">{row.feature}</Table.Cell>
                  <Table.Cell>{row.us}</Table.Cell>
                  <Table.Cell className="text-kumo-subtle">
                    {row.them}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </div>
        {alternatives.length > 0 && (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-kumo-hairline px-5 py-3">
            <span className="text-kumo-subtle">{COPY.compareMore}</span>
            {alternatives.map((alternative, index) => (
              <span
                key={alternative.slug}
                className="flex items-baseline gap-2"
              >
                {index > 0 && (
                  <span className="text-kumo-subtle" aria-hidden="true">
                    ·
                  </span>
                )}
                <KumoLink href={`/alternativesto/${alternative.slug}`}>
                  {COPY.alternatives(alternative.name)}
                </KumoLink>
              </span>
            ))}
          </div>
        )}
      </div>
    </Panel>
  )
}

function SettingsTable({ rows }: { rows: SettingRow[] }) {
  return (
    <div className="overflow-hidden rounded-lg ring ring-kumo-hairline">
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.Head>{COPY.setting}</Table.Head>
            <Table.Head>{COPY.whatItIs}</Table.Head>
            <Table.Head>{COPY.required}</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((row) => (
            <Table.Row key={row.name}>
              <Table.Cell className="font-medium whitespace-nowrap">
                {row.name}
              </Table.Cell>
              <Table.Cell className="text-kumo-subtle">{row.what}</Table.Cell>
              <Table.Cell>
                {row.required ? (
                  COPY.yes
                ) : (
                  <span className="text-kumo-subtle">{COPY.optional}</span>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </div>
  )
}

/** Questions open in place. The first says what the install form asks for. */
function FaqPanel({
  settings,
  items
}: {
  settings: SettingRow[]
  items: FaqItem[]
}) {
  const question = (title: string, answer: ReactNode) => (
    <details key={title} className="ks-faq py-3">
      <summary className="flex cursor-pointer items-center justify-between gap-3 font-medium">
        {title}
        <CaretDownIcon
          aria-hidden="true"
          size={14}
          className="ks-faq-caret shrink-0 text-kumo-subtle"
        />
      </summary>
      <div className="mt-2">{answer}</div>
    </details>
  )
  return (
    <Panel title={COPY.faq}>
      <div className="-my-2 divide-y divide-kumo-hairline">
        {question(
          COPY.settingsQuestion,
          <div className="grid gap-3">
            <p className="text-kumo-subtle">{COPY.settingsIntro}</p>
            <SettingsTable rows={settings} />
          </div>
        )}
        {items.map((item) =>
          question(
            item.question,
            <p className="text-kumo-subtle">{item.answer}</p>
          )
        )}
      </div>
    </Panel>
  )
}

export interface SiteAppViewProps {
  app: AppDetails
  alternatives: AlternativeLink[]
  /** Apps in the same first category, best rated first. */
  related: CatalogueApp[]
  /** App name → icon file, for the closing band. */
  icons: Record<string, string>
  signedIn: boolean
}

/**
 * The public app page: the name and Install, the screenshots, then six
 * sections (about, features, resources, versions, comparison, questions)
 * beside the details, as the app stores lay theirs out.
 */
export function SiteAppView({
  app,
  alternatives,
  related,
  icons,
  signedIn
}: SiteAppViewProps) {
  const router = useRouter()
  const formatDate = useDate()
  const name = app.display_name
  const blocks = blocksOf(app)
  const hero = heroOf(blocks)
  const cta = ctaOf(blocks)
  const comparison = comparisonOf(blocks)
  const features = featuresOf(blocks)
  const { versions, current } = versionsOf(app)
  const base = baseResources(app, current)
  const screenshots = extractScreenshots(app.marketing_content)
  const about = aboutParagraphs(app.description ?? "", features.length > 0)
  const website = hero?.website_url || app.devsite
  const tagline = hero?.headline || app.short_description
  const firstCategory = app.categories[0]
  // The public feed gives a net rating (upvotes minus downvotes), not upvotes.
  const score = Number(app.rating)

  // Lead with the product the comparison is about, if it has a page.
  const rival = (comparison?.other_name ?? "").toLowerCase()
  const leadAlternative =
    alternatives.find((alternative) =>
      rival.includes(alternative.name.toLowerCase())
    ) ?? alternatives[0]

  return (
    <SiteAppLinks>
      <section className="ks-cell ks-app-top">
        <div className="grid grid-cols-1 gap-8">
          <nav aria-label={COPY.breadcrumb} className="ks-crumbs">
            <Link href={kumoRoutes.apps}>{COPY.apps}</Link>
            <CaretRightIcon aria-hidden="true" size={12} />
            <span aria-current="page" className="text-kumo-default">
              {name}
            </span>
          </nav>

          <div className="ks-app-head">
            <header className="grid min-w-0 grid-cols-1 gap-4">
              <div className="flex items-center gap-4">
                <AppIcon
                  icon={app.icon_image}
                  name={name}
                  className="size-14 rounded-xl text-lg"
                />
                <div className="grid min-w-0 gap-1">
                  <h1 className="text-2xl font-semibold">{name}</h1>
                  {tagline && <p className="ks-tagline">{tagline}</p>}
                </div>
              </div>
              <div className="ks-trust">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                  <span className="font-medium text-kumo-default">
                    {app.publisher}
                  </span>
                  {app.categories.map((category) => (
                    <Badge key={category} variant="outline">
                      {category}
                    </Badge>
                  ))}
                </span>
                <Separator />
                <span
                  className="inline-flex items-center gap-1.5 tabular-nums"
                  title={COPY.rating(score)}
                >
                  <ThumbsUpIcon aria-hidden="true" size={14} />
                  {score}
                  <span className="sr-only">{COPY.rating(score)}</span>
                </span>
                {leadAlternative && (
                  <>
                    <Separator />
                    <span>
                      {COPY.alternativeTo}{" "}
                      <KumoLink
                        href={`/alternativesto/${leadAlternative.slug}`}
                      >
                        {leadAlternative.name}
                      </KumoLink>
                      {alternatives.length > 1 &&
                        COPY.andMore(alternatives.length - 1)}
                    </span>
                  </>
                )}
                {website && (
                  <>
                    <Separator />
                    <KumoLink
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {host(website)}
                      <KumoLink.ExternalIcon />
                    </KumoLink>
                  </>
                )}
              </div>
            </header>

            <div className="ks-app-get">
              <InstallButton
                appId={app.id}
                appName={name}
                slots={base.slots}
                signedIn={signedIn}
              />
              <p className="text-center text-kumo-subtle">
                {requirementsLine(base)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {screenshots.length > 0 && (
        <section className="ks-cell ks-app-gallery">
          <AppScreenshots
            images={screenshots}
            appName={name}
            layout="gallery"
          />
        </section>
      )}

      <section className="ks-cell ks-apps-sec">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 grid-cols-1 gap-6">
            {about.length > 0 && (
              <Panel title={COPY.about(name)}>
                <div className="grid grid-cols-1 gap-3">
                  {about.length > 1 ? (
                    <Fold
                      label={COPY.readMore}
                      more={<Markdown content={about.slice(1).join("\n\n")} />}
                    >
                      <Markdown content={about[0]} />
                    </Fold>
                  ) : (
                    <Markdown content={about[0]} />
                  )}
                </div>
              </Panel>
            )}

            {features.length > 0 && (
              <Panel title={COPY.features}>
                <FeatureList items={features} />
              </Panel>
            )}

            <ResourcesPanel appName={name} base={base} />

            <div id="versions" className="scroll-mt-4">
              <VersionsPanel
                versions={versions}
                current={current}
                fallbackSlots={app.app_slots}
              />
            </div>

            {comparison && (
              <ComparisonPanel
                comparison={comparison}
                alternatives={alternatives}
              />
            )}

            <FaqPanel
              settings={settingRows(app, versions.length, current)}
              items={faqOf(blocks)}
            />
          </div>

          <aside className="lg:sticky lg:top-4">
            <Panel title={COPY.details}>
              <dl className="-my-2 divide-y divide-kumo-hairline">
                <DetailRow label={COPY.version} fit>
                  <span className="truncate">
                    <span className="font-mono text-[0.9em]">
                      {current?.version ?? app.version}
                    </span>
                    {versions.length > 1 && (
                      <>
                        <span className="text-kumo-subtle"> · </span>
                        <a href="#versions" className="font-normal">
                          {COPY.available(versions.length)}
                        </a>
                      </>
                    )}
                  </span>
                </DetailRow>
                <DetailRow label={COPY.appSlots}>{base.slots}</DetailRow>
                <DetailRow
                  label={base.memory ? COPY.minimumMemory : COPY.memory}
                >
                  {base.memory ? gigabytes(base.memory) : COPY.noLimit}
                </DetailRow>
                <DetailRow label={base.cpus ? COPY.minimumCpus : COPY.cpu}>
                  {base.cpus || COPY.noLimit}
                </DetailRow>
                <DetailRow label={COPY.publisher}>{app.publisher}</DetailRow>
                <DetailRow label={COPY.ratingLabel} fit>
                  <span
                    className="inline-flex items-center gap-1.5 tabular-nums"
                    title={COPY.rating(score)}
                  >
                    <ThumbsUpIcon aria-hidden="true" size={14} />
                    {score}
                  </span>
                </DetailRow>
                <DetailRow label={COPY.added}>
                  {formatDate(app.created_at)}
                </DetailRow>
                {versions[0] && (
                  <DetailRow label={COPY.updated}>
                    {formatDate(versions[0].created_at)}
                  </DetailRow>
                )}
                {website && (
                  <DetailRow label={COPY.website} fit>
                    <KumoLink
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {host(website)}
                      <KumoLink.ExternalIcon />
                    </KumoLink>
                  </DetailRow>
                )}
              </dl>
            </Panel>
          </aside>
        </div>
      </section>

      {related.length > 0 && firstCategory && (
        <section className="ks-cell ks-apps-sec">
          <Section
            title={COPY.moreIn(firstCategory)}
            onSeeAll={() =>
              router.push(
                `${kumoRoutes.apps}?category=${encodeURIComponent(firstCategory)}`
              )
            }
          >
            <ul className="grid list-none grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((relatedApp) => (
                <li key={relatedApp.id} className="min-w-0">
                  <ShelfCard app={relatedApp} />
                </li>
              ))}
            </ul>
          </Section>
        </section>
      )}

      <ClosingBand
        icons={icons}
        heading={cta?.headline || COPY.bandHeading(name)}
        text={cta?.description || app.short_description}
        actions={
          <>
            <InstallButton
              appId={app.id}
              appName={name}
              slots={base.slots}
              signedIn={signedIn}
              inBand
            />
            <Link className="ks-btn-clear" href={PLANS}>
              {COPY.seePlans}
            </Link>
          </>
        }
      />
    </SiteAppLinks>
  )
}
