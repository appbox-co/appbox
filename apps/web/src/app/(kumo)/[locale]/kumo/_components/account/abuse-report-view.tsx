"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn, Empty, LinkButton } from "@cloudflare/kumo"
import { CheckCircleIcon, FlagIcon } from "@phosphor-icons/react"
import {
  ABUSE_STATUS_LABELS,
  type AbuseReportDetail,
  type AbuseTimelineEntry
} from "@/api/account/account"
import { RAIL_FALLBACK, ShellRail } from "../app-shell"
import { kumoRoutes } from "../kumo-routes"
import { EMPTY_IN_CARD, type Loadable } from "../shared"
import { DetailRow } from "../ui/detail-row"
import { Panel } from "../ui/panel"
import { ShortDate, useRelativeTime } from "../ui/short-date"
import { ViewSkeleton } from "../ui/skeletons"
import {
  abuseCodeKey,
  abuseGroup,
  AbuseStatusBadge,
  UNDER_INVESTIGATION,
  useAbuseStatusText,
  type AbuseGroup
} from "./abuse-status"

export interface AbuseReportViewProps {
  report: Loadable<AbuseReportDetail>
  /**
   * The conversation about the report, supplied by the page (`Comments`).
   * It brings its own card.
   */
  conversation: ReactNode
}

/* -------------------------------------------------------------------------- */
/*  Timeline                                                                   */
/* -------------------------------------------------------------------------- */

/** The colour of the step the case is at now; earlier steps stay quiet. */
const CURRENT_STEP_TONE: Record<AbuseGroup, string> = {
  waiting: "text-kumo-danger",
  open: "text-kumo-warning",
  resolved: "text-kumo-success",
  closed: "text-kumo-subtle"
}

/** The steps the case has been through, oldest first, as the older page orders them. */
export function AbuseTimeline({
  entries,
  forReporter = false
}: {
  entries: AbuseTimelineEntry[]
  /** Leaves out why the automatic check failed. */
  forReporter?: boolean
}) {
  const t = useTranslations("kumo.account")
  const statusText = useAbuseStatusText()
  const relativeTime = useRelativeTime()
  if (entries.length === 0) {
    return <p className="text-kumo-subtle">{t("abuse.noTimeline")}</p>
  }
  const steps = [...entries].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )

  return (
    <ol className="grid list-none grid-cols-1">
      {steps.map((entry, index) => {
        const known = ABUSE_STATUS_LABELS[entry.status]
        // What the step's group is worked out from.
        const status = known ?? `Status ${entry.status}`
        const label = !known
          ? t("abuse.unknownStatus", { code: entry.status })
          : forReporter && UNDER_INVESTIGATION.includes(entry.status)
            ? t("abuseGroup.open")
            : statusText(known, entry.status).full
        // What each status means for the case, as the older page words it.
        const message = known
          ? t(`abuseTimeline.${abuseCodeKey(entry.status)}`)
          : ""
        const last = index === steps.length - 1
        return (
          <li
            key={
              entry.id ??
              `${entry.abuse_id}-${entry.status}-${entry.created_at}`
            }
            className="relative flex gap-3 pb-5 last:pb-0"
          >
            {/* The line down to the next step. */}
            {!last && (
              <span
                aria-hidden="true"
                className="absolute start-[7.5px] top-6 bottom-0.5 w-px bg-kumo-line"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "flex h-lh shrink-0 items-center",
                last
                  ? CURRENT_STEP_TONE[abuseGroup(status, entry.status)]
                  : "text-kumo-inactive"
              )}
            >
              <CheckCircleIcon size={16} weight="fill" />
            </span>
            <div className="grid min-w-0 gap-0.5">
              <p className="font-medium">{label}</p>
              <time
                dateTime={entry.created_at}
                title={new Date(entry.created_at).toLocaleString()}
                className="text-kumo-subtle tabular-nums"
                suppressHydrationWarning
              >
                {relativeTime(entry.created_at)}
              </time>
              {message && <p className="mt-1 text-kumo-subtle">{message}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* -------------------------------------------------------------------------- */
/*  Details                                                                    */
/* -------------------------------------------------------------------------- */

/** The report's facts: shown beside the page, wherever there is room for them. */
function Details({ report }: { report: AbuseReportDetail }) {
  const t = useTranslations("account")

  return (
    <dl className="grid grid-cols-1 divide-y divide-kumo-hairline">
      <DetailRow label={t("abuse.id")} fit>
        <span className="font-mono text-[0.9em]">#{report.id}</span>
      </DetailRow>
      <DetailRow label={t("abuse.status")} fit>
        <AbuseStatusBadge
          status={report.status}
          statusCode={report.statusCode}
        />
      </DetailRow>
      {report.complainant && (
        <DetailRow label={t("abuse.complainant")} fit>
          <span title={report.complainant} className="truncate">
            {report.complainant}
          </span>
        </DetailRow>
      )}
      {report.cyloname && (
        <DetailRow label="Appbox" fit>
          <span className="truncate font-mono text-[0.9em]">
            {report.cyloname}
          </span>
        </DetailRow>
      )}
      <DetailRow label={t("abuse.date")} fit>
        <span className="font-normal">
          <ShortDate value={report.created_at} />
        </span>
      </DetailRow>
    </dl>
  )
}

/* -------------------------------------------------------------------------- */
/*  View                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * One abuse report: how the case has moved, what was reported, any response
 * from the Appbox team and the conversation about it, down a main column. The
 * report's facts sit beside it: in the shell's right-hand column once that
 * docks, in a column of the page until then, and first on a phone.
 */
export function AbuseReportView({
  report: reportState,
  conversation
}: AbuseReportViewProps) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")
  const tCommon = useTranslations("kumo.common")

  if (reportState.status === "loading") return <ViewSkeleton icon />

  if (reportState.status === "error") {
    return (
      <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
        <Empty
          className={EMPTY_IN_CARD}
          icon={<FlagIcon size={40} />}
          title={tKumo("abuse.reportLoadFailedTitle")}
          description={tKumo("abuse.reportLoadFailedHint")}
          contents={
            <LinkButton href={kumoRoutes.abuseReports} variant="secondary">
              {tKumo("abuse.backToList")}
            </LinkButton>
          }
        />
      </div>
    )
  }

  const report = reportState.data

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="flex items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-kumo-base text-kumo-subtle ring ring-kumo-line">
          <FlagIcon size={26} />
        </span>
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="min-w-0 text-2xl font-semibold break-words">
              {report.subject}
            </h1>
            <AbuseStatusBadge
              status={report.status}
              statusCode={report.statusCode}
            />
          </div>
          <p className="text-kumo-subtle">{t("abuse.detailDescription")}</p>
        </div>
      </header>

      {/* The facts sit in the shell's right-hand column once it docks. */}
      <ShellRail>
        <div className="p-4">
          <section className="rounded-lg bg-kumo-base px-4 pt-3.5 pb-2 shadow-xs ring ring-kumo-line">
            <h2 className="font-medium">{tCommon("details")}</h2>
            <div className="mt-1.5">
              <Details report={report} />
            </div>
          </section>
        </div>
      </ShellRail>

      {/* Until then they are a column of the page, or lead it on a small screen. */}
      {/* The second column sizes itself, so it leaves no gap once it hides. */}
      <div className="grid grid-cols-1 items-start gap-y-6 xl:grid-cols-[minmax(0,1fr)_auto]">
        <aside
          className={cn(
            "xl:sticky xl:top-0 xl:order-last xl:ms-6 xl:w-80",
            RAIL_FALLBACK
          )}
        >
          <Panel title={tCommon("details")}>
            <div className="-my-2">
              <Details report={report} />
            </div>
          </Panel>
        </aside>

        <div className="grid min-w-0 grid-cols-1 gap-6">
          <Panel title={tKumo("abuse.timeline")}>
            <AbuseTimeline entries={report.timeline ?? []} />
          </Panel>

          <Panel title={tKumo("abuse.reportDetails")}>
            <div className="grid gap-2">
              <h3 className="font-medium text-kumo-subtle">
                {t("abuse.description")}
              </h3>
              {report.description ? (
                <p className="rounded-lg bg-kumo-tint px-4 py-3 break-words whitespace-pre-wrap">
                  {report.description}
                </p>
              ) : (
                <p className="text-kumo-subtle">
                  {tKumo("abuse.noDescription")}
                </p>
              )}
            </div>
          </Panel>

          {report.admin_response && (
            <Panel title={tKumo("abuse.adminResponse")}>
              <p className="break-words whitespace-pre-wrap">
                {report.admin_response}
              </p>
            </Panel>
          )}

          {conversation}
        </div>
      </div>
    </div>
  )
}
