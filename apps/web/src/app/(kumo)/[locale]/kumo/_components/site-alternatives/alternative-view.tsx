"use client"

import {
  Badge,
  buttonVariants,
  Link as KumoLink,
  LinkButton,
  Table
} from "@cloudflare/kumo"
import { CaretRightIcon, CheckIcon, MinusIcon } from "@phosphor-icons/react"
import { Link, useRouter } from "@/i18n/routing"
import { appGridClass } from "../appstore/app-store-cards"
import { Section } from "../appstore/app-store-discover"
import { Markdown } from "../appstore/markdown"
import { kumoRoutes } from "../kumo-routes"
import { AppRow, TABLE_FRAME } from "../site-apps/app-row"
import { QuestionBand } from "../site-apps/question-band"
import { ClosingBand } from "../site/closing-band"
import { useDayFormat } from "../ui/short-date"
import { AlternativeCard } from "./alternative-card"
import type {
  AlternativeOption,
  AlternativeView,
  ListedAlternative
} from "./alternatives-data"
import { OptionIcon } from "./option-icon"
import { OptionShot } from "./option-shot"

const COPY = {
  alternatives: "Alternatives",
  breadcrumb: "Breadcrumb",
  options: (count: number) => `${count} options compared`,
  onAppbox: (count: number) => `${count} on Appbox`,
  updated: (date: string) => `Updated ${date}`,
  lineup: "Options compared",
  recommendation: "Recommendation",
  criterion: "Criterion",
  bestFor: "Best for:",
  strengths: "Strengths",
  limitations: "Limitations",
  chooseIf: "Choose it if",
  avoidIf: "Look elsewhere if",
  questions: (name: string) =>
    `Questions to answer before choosing a ${name} alternative`,
  more: "More comparisons",
  bandHeading: "Get your Appbox.",
  bandText: "Pick a plan and install your first app.",
  seePlans: "See plans",
  browseApps: "Browse apps"
} as const

/** Recommended options get the brand badge; other labels are plain. */
const RECOMMENDED = /recommend/i

const optionId = (index: number) => `option-${index + 1}`

function Separator() {
  return <span className="ks-sep" aria-hidden="true" />
}

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

function Points({ items, strengths }: { items: string[]; strengths: boolean }) {
  const Icon = strengths ? CheckIcon : MinusIcon
  return (
    <ul className="ks-alt-points">
      {items.map((item) => (
        <li key={item}>
          <span className={strengths ? "text-kumo-success" : undefined}>
            <Icon aria-hidden="true" size={16} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  )
}

function OptionLinkButton({ option }: { option: AlternativeOption }) {
  const link = option.link
  if (!link) return null
  if (link.external) {
    return (
      <LinkButton href={link.href} external variant="secondary">
        {link.label}
      </LinkButton>
    )
  }
  return (
    <Link href={link.href} className={buttonVariants({ variant: "primary" })}>
      {link.label}
    </Link>
  )
}

/** One option: what it is and where it falls short, with its screenshot beside it. */
function OptionRow({
  option,
  index
}: {
  option: AlternativeOption
  index: number
}) {
  return (
    <section id={optionId(index)} className="ks-app-row">
      <div className="ks-alt-option" data-shot={option.shot ? "" : undefined}>
        <div className="grid min-w-0 content-start gap-5">
          <div className="flex items-center gap-3">
            <OptionIcon
              name={option.name}
              icon={option.icon}
              appbox={option.appbox}
              className="size-10 rounded-lg text-base"
            />
            <div className="grid min-w-0 gap-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h3 className="ks-app-row-title">{option.name}</h3>
                {option.label && (
                  <Badge
                    variant={
                      RECOMMENDED.test(option.label) ? "primary" : "outline"
                    }
                  >
                    {option.label}
                  </Badge>
                )}
              </div>
              {option.bestFor && (
                <p className="text-kumo-subtle">
                  {COPY.bestFor} {option.bestFor}
                </p>
              )}
            </div>
          </div>

          <p className="ks-prose">{option.summary}</p>

          {(option.strengths.length > 0 || option.limitations.length > 0) && (
            <div className="ks-alt-two">
              {option.strengths.length > 0 && (
                <div className="grid content-start gap-2">
                  <h4 className="font-medium">{COPY.strengths}</h4>
                  <Points items={option.strengths} strengths />
                </div>
              )}
              {option.limitations.length > 0 && (
                <div className="grid content-start gap-2">
                  <h4 className="font-medium">{COPY.limitations}</h4>
                  <Points items={option.limitations} strengths={false} />
                </div>
              )}
            </div>
          )}

          {(option.chooseIf || option.avoidIf) && (
            <dl className="ks-alt-fit">
              {option.chooseIf && (
                <div>
                  <dt>{COPY.chooseIf}</dt>
                  <dd>{option.chooseIf}</dd>
                </div>
              )}
              {option.avoidIf && (
                <div>
                  <dt>{COPY.avoidIf}</dt>
                  <dd>{option.avoidIf}</dd>
                </div>
              )}
            </dl>
          )}

          {option.link && (
            <div className="flex flex-wrap gap-2">
              <OptionLinkButton option={option} />
            </div>
          )}
        </div>

        {option.shot && <OptionShot name={option.name} shot={option.shot} />}
      </div>
    </section>
  )
}

function MatrixRow({
  matrix
}: {
  matrix: NonNullable<AlternativeView["matrix"]>
}) {
  return (
    <AppRow title={matrix.title ?? ""}>
      {matrix.intro && (
        <p className="ks-prose text-kumo-subtle">{matrix.intro}</p>
      )}
      <div className={TABLE_FRAME}>
        <Table className="ks-alt-table">
          <Table.Header>
            <Table.Row>
              <Table.Head>
                <span className="sr-only">{COPY.criterion}</span>
              </Table.Head>
              {matrix.columns.map((column) => (
                <Table.Head key={column.key}>
                  {column.note ? (
                    column.label
                  ) : (
                    <span className="flex items-center gap-2">
                      <OptionIcon
                        name={column.label}
                        icon={column.icon}
                        appbox={column.appbox}
                        className="size-6"
                      />
                      {column.label}
                    </span>
                  )}
                </Table.Head>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {matrix.rows.map((row) => (
              <Table.Row key={row.label}>
                <Table.Cell className="font-medium">{row.label}</Table.Cell>
                {matrix.columns.map((column) => (
                  <Table.Cell
                    key={column.key}
                    className={column.note ? "text-kumo-subtle" : undefined}
                  >
                    {row.values[column.key] ?? ""}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </div>
    </AppRow>
  )
}

export interface SiteAlternativeViewProps {
  page: AlternativeView
  /** Other pages that compare the same apps. */
  related: ListedAlternative[]
  /** App name → icon file, for the closing band. */
  icons: Record<string, string>
}

/**
 * A comparison page: the service and the options, the authored verdict, the
 * comparison table, one row per option with its screenshot beside it, then
 * the questions in a band of their own. The rows sit on the page divided by
 * hairlines, as on the app page.
 */
export function SiteAlternativeView({
  page,
  related,
  icons
}: SiteAlternativeViewProps) {
  const router = useRouter()
  const formatDay = useDayFormat()
  const onAppbox = page.options.filter((option) => option.onAppbox).length

  return (
    <>
      <section className="ks-cell ks-app-top">
        <div className="grid grid-cols-1 gap-6">
          <nav aria-label={COPY.breadcrumb} className="ks-crumbs">
            <Link href={kumoRoutes.alternatives}>{COPY.alternatives}</Link>
            <CaretRightIcon aria-hidden="true" size={12} />
            <span aria-current="page" className="text-kumo-default">
              {page.name}
            </span>
          </nav>

          <div className="grid gap-3">
            <h1 className="ks-alt-h1">{page.headline}</h1>
            {page.subheadline && (
              <p className="ks-tagline ks-alt-sub">{page.subheadline}</p>
            )}
          </div>

          <div className="ks-trust">
            <span>{COPY.options(page.options.length)}</span>
            {onAppbox > 0 && (
              <>
                <Separator />
                <span>{COPY.onAppbox(onAppbox)}</span>
              </>
            )}
            <Separator />
            <span>{COPY.updated(formatDay(page.updatedAt))}</span>
            {page.website && (
              <>
                <Separator />
                <KumoLink
                  href={page.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {host(page.website)}
                  <KumoLink.ExternalIcon />
                </KumoLink>
              </>
            )}
          </div>

          {page.options.length > 0 && (
            <ul className="ks-alt-lineup" aria-label={COPY.lineup}>
              {page.options.map((option, index) => (
                <li key={option.name}>
                  <a href={`#${optionId(index)}`} className="ks-alt-chip">
                    <OptionIcon
                      name={option.name}
                      icon={option.icon}
                      appbox={option.appbox}
                      className="size-6"
                    />
                    {option.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="ks-cell ks-alt-body">
        {page.recommendation && (
          <AppRow title={page.recommendation.title ?? COPY.recommendation}>
            <div className="ks-prose grid grid-cols-1 gap-3">
              <Markdown content={page.recommendation.content} />
            </div>
          </AppRow>
        )}

        {page.matrix && <MatrixRow matrix={page.matrix} />}

        {page.sections.title && (
          <AppRow title={page.sections.title}>
            {page.sections.intro && (
              <p className="ks-prose text-kumo-subtle">{page.sections.intro}</p>
            )}
          </AppRow>
        )}

        {page.options.map((option, index) => (
          <OptionRow key={option.name} option={option} index={index} />
        ))}
      </section>

      {page.questions && (
        <QuestionBand
          title={page.questions.title ?? COPY.questions(page.name)}
          intro={page.questions.intro}
          items={page.questions.items.map((item) => ({
            question: item.question,
            answer: (
              <div className="grid gap-2">
                {item.answer && (
                  <p className="text-kumo-default">{item.answer}</p>
                )}
                <p>{item.guidance}</p>
              </div>
            )
          }))}
        />
      )}

      {related.length > 0 && (
        <section className="ks-cell ks-apps-sec">
          <Section
            title={COPY.more}
            onSeeAll={() => router.push(kumoRoutes.alternatives)}
          >
            <ul className={appGridClass}>
              {related.map((item) => (
                <li key={item.slug} className="min-w-0">
                  <AlternativeCard page={item} />
                </li>
              ))}
            </ul>
          </Section>
        </section>
      )}

      <ClosingBand
        icons={icons}
        heading={page.cta?.headline ?? COPY.bandHeading}
        text={page.cta?.description ?? COPY.bandText}
        actions={
          page.cta ? (
            <>
              {page.cta.external ? (
                <a
                  className="ks-btn-white"
                  href={page.cta.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {page.cta.label}
                </a>
              ) : (
                <Link className="ks-btn-white" href={page.cta.href}>
                  {page.cta.label}
                </Link>
              )}
              <Link className="ks-btn-clear" href={kumoRoutes.plans}>
                {COPY.seePlans}
              </Link>
            </>
          ) : (
            <>
              <Link className="ks-btn-white" href={kumoRoutes.plans}>
                {COPY.seePlans}
              </Link>
              <Link className="ks-btn-clear" href={kumoRoutes.apps}>
                {COPY.browseApps}
              </Link>
            </>
          )
        }
      />
    </>
  )
}
