"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, Link as KumoLink, Table } from "@cloudflare/kumo"
import {
  BookOpenIcon,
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
import { VersionsTable } from "../appstore/versions-table"
import { kumoRoutes } from "../kumo-routes"
import type { AlternativeLink } from "../site-alternatives/alternatives-data"
import { ClosingBand } from "../site/closing-band"
import { AppIcon } from "../ui/app-icon"
import { DetailRow } from "../ui/detail-row"
import { useDayFormat } from "../ui/short-date"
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
import { ResourcesRow } from "./app-resources"
import { AppRow, TABLE_FRAME } from "./app-row"
import type { ListedApp } from "./catalogue-data"
import { QuestionBand } from "./question-band"
import { host, Separator } from "./trust-row"

const FEATURES_SHOWN = 6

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

/** The button under a section that shows the rest of it. */
function ShowMore({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div>
      <Button variant="ghost" size="sm" className="-ms-2" onClick={onClick}>
        {label}
      </Button>
    </div>
  )
}

/**
 * Shows more text when asked. The rest is in the page from the start, only
 * hidden, so search engines read it too.
 */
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
      <div className={open ? "contents" : "hidden"}>{more}</div>
      {!open && <ShowMore label={label} onClick={() => setOpen(true)} />}
    </>
  )
}

/**
 * The features in a grid ruled by hairlines. Past the first six they are in
 * the page but hidden, so search engines read them too; one list keeps the
 * rules between rows right when they show.
 */
function FeatureList({ items }: { items: FeatureItem[] }) {
  const [all, setAll] = useState(false)
  const folds = items.length > FEATURES_SHOWN
  const t = useTranslations("kumo.appPage")
  return (
    <>
      <ul className="ks-feats">
        {items.map((item, index) => {
          const FeatureIcon = FEATURE_ICONS[item.icon] ?? SquaresFourIcon
          return (
            <li
              key={item.title}
              className="ks-feat"
              hidden={folds && !all && index >= FEATURES_SHOWN}
            >
              <FeatureIcon
                aria-hidden="true"
                size={20}
                className="ks-feat-icon"
              />
              <h3 className="font-medium">{item.title}</h3>
              <p className="line-clamp-2 text-kumo-subtle">
                {item.description}
              </p>
            </li>
          )
        })}
      </ul>
      {folds && !all && (
        <ShowMore
          label={t("showFeatures", { count: items.length })}
          onClick={() => setAll(true)}
        />
      )}
    </>
  )
}

function ReleaseNotes({ version }: { version: AppVersion }) {
  const t = useTranslations("kumo.appPage")
  const formatDate = useDayFormat()
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-[0.9em]">{version.version}</span>
        <span className="text-kumo-subtle">
          {formatDate(version.created_at)}
        </span>
      </div>
      <p className="[overflow-wrap:anywhere]">
        {version.changes || (
          <span className="text-kumo-subtle">{t("noNotes")}</span>
        )}
      </p>
    </div>
  )
}

/** The latest notes, then every version you can install, newest first. */
function VersionsRow({
  versions,
  current,
  fallbackSlots
}: {
  versions: AppVersion[]
  current: AppVersion | undefined
  fallbackSlots: number
}) {
  const t = useTranslations("kumo.appPage")
  const tApp = useTranslations("appstore.app")
  const [latest] = versions
  if (!latest) return null

  if (versions.length === 1) {
    return (
      <AppRow id="versions" title={t("whatsNew")}>
        <ReleaseNotes version={latest} />
      </AppRow>
    )
  }

  return (
    <AppRow id="versions" title={tApp("versions")} count={versions.length}>
      <div className="grid gap-1.5">
        <span className="font-medium">{t("whatsNew")}</span>
        <ReleaseNotes version={latest} />
      </div>
      <div className={TABLE_FRAME}>
        <VersionsTable
          versions={versions}
          current={current}
          notesShownAbove={latest}
          fallbackSlots={fallbackSlots}
        />
      </div>
    </AppRow>
  )
}

function ComparisonRow({
  comparison,
  alternatives
}: {
  comparison: ComparisonBlock
  alternatives: AlternativeLink[]
}) {
  const t = useTranslations("kumo.appPage")
  return (
    <AppRow title={comparison.title ?? ""}>
      <div className={TABLE_FRAME}>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>
                <span className="sr-only">{t("comparisonFeature")}</span>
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
                <Table.Cell className="text-kumo-subtle">{row.them}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </div>
      {alternatives.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-kumo-subtle">{t("compareMore")}</span>
          {alternatives.map((alternative, index) => (
            <span key={alternative.slug} className="flex items-baseline gap-2">
              {index > 0 && (
                <span className="text-kumo-subtle" aria-hidden="true">
                  ·
                </span>
              )}
              <KumoLink href={kumoRoutes.alternative(alternative.slug)}>
                {t("alternativesLink", { name: alternative.name })}
              </KumoLink>
            </span>
          ))}
        </div>
      )}
    </AppRow>
  )
}

function SettingsTable({ rows }: { rows: SettingRow[] }) {
  const t = useTranslations("kumo.appPage")
  return (
    <div className={TABLE_FRAME}>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.Head>{t("setting")}</Table.Head>
            <Table.Head>{t("whatItIs")}</Table.Head>
            <Table.Head>{t("required")}</Table.Head>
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
                  t("yes")
                ) : (
                  <span className="text-kumo-subtle">{t("optional")}</span>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </div>
  )
}

/** The app's questions, led by what the install form asks for. */
function FaqBand({
  settings,
  items
}: {
  settings: SettingRow[]
  items: FaqItem[]
}) {
  const t = useTranslations("kumo.appPage")
  return (
    <QuestionBand
      title={t("faq")}
      items={[
        {
          question: t("settingsQuestion"),
          answer: (
            <div className="grid gap-3">
              <p>{t("settingsIntro")}</p>
              <SettingsTable rows={settings} />
            </div>
          )
        },
        ...items.map((item) => ({
          question: item.question,
          answer: <p>{item.answer}</p>
        }))
      ]}
    />
  )
}

export interface SiteAppViewProps {
  app: AppDetails
  alternatives: AlternativeLink[]
  /** Apps in the same first category, best rated first. */
  related: ListedApp[]
  /** App name → icon file, for the closing band. */
  icons: Record<string, string>
  signedIn: boolean
}

/**
 * The public app page: the name and Install, the screenshots, then five
 * sections (about, features, resources, versions, comparison) beside the
 * details, and the questions in a band of their own. The sections sit on the
 * page divided by hairlines, as on cloudflare.com's product pages.
 */
export function SiteAppView({
  app,
  alternatives,
  related,
  icons,
  signedIn
}: SiteAppViewProps) {
  const t = useTranslations("kumo.appPage")
  const tCommon = useTranslations("kumo.common")
  const tApp = useTranslations("appstore.app")
  const tNav = useTranslations("site.navigation")
  const router = useRouter()
  const formatDate = useDayFormat()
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
    <>
      <section className="ks-cell ks-app-top">
        <div className="grid grid-cols-1 gap-8">
          <nav aria-label={tCommon("breadcrumb")} className="ks-crumbs">
            <Link href={kumoRoutes.apps}>{tNav("apps")}</Link>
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
                  title={t("ratingTitle", { score })}
                >
                  <ThumbsUpIcon aria-hidden="true" size={14} />
                  {score}
                  <span className="sr-only">{t("ratingTitle", { score })}</span>
                </span>
                {leadAlternative && (
                  <>
                    <Separator />
                    <span>
                      {t.rich(
                        alternatives.length > 1
                          ? "alternativeToMore"
                          : "alternativeTo",
                        {
                          name: leadAlternative.name,
                          count: alternatives.length - 1,
                          link: (chunks) => (
                            <KumoLink
                              href={kumoRoutes.alternative(
                                leadAlternative.slug
                              )}
                            >
                              {chunks}
                            </KumoLink>
                          )
                        }
                      )}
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
                {requirementsLine(base, t)}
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

      <section className="ks-cell ks-app-body">
        <div className="ks-app-main">
          {about.length > 0 && (
            <AppRow title={t("about", { name })}>
              <div className="ks-prose grid grid-cols-1 gap-3">
                {about.length > 1 ? (
                  <Fold
                    label={t("readMore")}
                    more={<Markdown content={about.slice(1).join("\n\n")} />}
                  >
                    <Markdown content={about[0]} />
                  </Fold>
                ) : (
                  <Markdown content={about[0]} />
                )}
              </div>
            </AppRow>
          )}

          {features.length > 0 && (
            <AppRow title={tNav("features")}>
              <FeatureList items={features} />
            </AppRow>
          )}

          <ResourcesRow appName={name} base={base} />

          <VersionsRow
            versions={versions}
            current={current}
            fallbackSlots={app.app_slots}
          />

          {comparison && (
            <ComparisonRow
              comparison={comparison}
              alternatives={alternatives}
            />
          )}
        </div>

        <aside className="ks-app-aside">
          <div className="ks-app-stick">
            <h2 className="ks-app-row-title">{tCommon("details")}</h2>
            <dl className="divide-y divide-kumo-hairline border-y border-kumo-hairline">
              <DetailRow label={tApp("version")} fit>
                <span className="truncate">
                  <span className="font-mono text-[0.9em]">
                    {current?.version ?? app.version}
                  </span>
                  {versions.length > 1 && (
                    <>
                      <span className="text-kumo-subtle"> · </span>
                      <a href="#versions" className="font-normal">
                        {t("versionsAvailable", { count: versions.length })}
                      </a>
                    </>
                  )}
                </span>
              </DetailRow>
              <DetailRow label={t("appSlots")}>{base.slots}</DetailRow>
              <DetailRow label={base.memory ? t("minimumMemory") : t("memory")}>
                {base.memory ? gigabytes(base.memory) : t("noLimit")}
              </DetailRow>
              <DetailRow label={base.cpus ? t("minimumCpus") : t("cpu")}>
                {base.cpus || t("noLimit")}
              </DetailRow>
              <DetailRow label={t("publisher")}>{app.publisher}</DetailRow>
              <DetailRow label={t("rating")} fit>
                <span
                  className="inline-flex items-center gap-1.5 tabular-nums"
                  title={t("ratingTitle", { score })}
                >
                  <ThumbsUpIcon aria-hidden="true" size={14} />
                  {score}
                </span>
              </DetailRow>
              <DetailRow label={tApp("added")}>
                {formatDate(app.created_at)}
              </DetailRow>
              {versions[0] && (
                <DetailRow label={t("updated")}>
                  {formatDate(versions[0].created_at)}
                </DetailRow>
              )}
              {website && (
                <DetailRow label={t("website")} fit>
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
          </div>
        </aside>
      </section>

      <FaqBand
        settings={settingRows(app, versions.length, current, t)}
        items={faqOf(blocks)}
      />

      {related.length > 0 && firstCategory && (
        <section className="ks-cell ks-apps-sec">
          <Section
            title={t("moreIn", { category: firstCategory })}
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
        heading={cta?.headline || t("bandHeading", { name })}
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
            <Link className="ks-btn-clear" href={kumoRoutes.plans}>
              {t("seePlans")}
            </Link>
          </>
        }
      />
    </>
  )
}
