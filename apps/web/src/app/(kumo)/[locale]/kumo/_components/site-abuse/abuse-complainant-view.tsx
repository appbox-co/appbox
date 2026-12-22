"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { Button, Dialog, Empty, Link, Loader } from "@cloudflare/kumo"
import {
  CheckCircleIcon,
  CheckIcon,
  LinkBreakIcon,
  type Icon
} from "@phosphor-icons/react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getAbuseReportWithToken,
  resolveAbuseReportWithToken,
  type AbuseReportDetail
} from "@/api/account/account"
import { AbuseTimeline } from "../account/abuse-report-view"
import {
  abuseGroup,
  AbuseGroupBadge,
  AbuseStatusBadge
} from "../account/abuse-status"
import { Comments } from "../comments/comments"
import { kumoRoutes } from "../kumo-routes"
import { AppRow } from "../site-apps/app-row"
import { DetailRow } from "../ui/detail-row"
import { ShortDate } from "../ui/short-date"

/** Waiting for our customer's answer: the one status the reporter can end. */
const WAITING_FOR_RESPONSE = 1

/**
 * Our team is looking into it. Their labels say why the automatic check
 * failed, which reads as a refusal to the person who sent the report.
 */
const UNDER_INVESTIGATION = [5, 6, 9, 10, 11]

/** A screen with nothing but a message, in place of the report. */
function Message({
  icon: MessageIcon = LinkBreakIcon,
  title,
  description
}: {
  icon?: Icon
  title: string
  description: string
}) {
  return (
    <section className="ks-cell">
      <div className="grid justify-items-center px-6 py-28">
        <Empty
          className="border-0 bg-transparent"
          icon={<MessageIcon size={40} />}
          title={title}
          description={description}
        />
      </div>
    </section>
  )
}

function Details({ report }: { report: AbuseReportDetail }) {
  const t = useTranslations("kumo.abuseComplainant")
  const tAccount = useTranslations("account.abuse")
  const code = (value: ReactNode) => (
    <span className="font-mono text-[0.9em] break-all">{value}</span>
  )
  const facts: [label: string, value: ReactNode][] = [
    [t("reportId"), code(report.isp_id ?? report.id)],
    [
      t("allegedDate"),
      report.timestamp && <ShortDate value={report.timestamp} />
    ],
    [t("notifier"), report.complainant],
    [tAccount("subject"), report.subject],
    [t("ip"), report.ip && code(report.ip)],
    [t("port"), report.port != null && code(report.port)],
    [t("filename"), report.filename && code(report.filename)]
  ]

  return (
    <dl className="divide-y divide-kumo-hairline">
      {facts.map(([label, value]) => (
        <DetailRow key={label} label={label} fit>
          <span className="min-w-0 wrap-anywhere">{value || "—"}</span>
        </DetailRow>
      ))}
    </dl>
  )
}

/**
 * One abuse report for the person who sent it: where the case stands, what
 * they reported and the messages about it. What it reads, sends and allows is
 * the older design's page, unchanged.
 */
export function AbuseComplainantView({ reportId }: { reportId: string }) {
  const t = useTranslations("kumo.abuseComplainant")
  const tAccount = useTranslations("kumo.account")
  const tCommon = useTranslations("kumo.common")
  const token = useSearchParams().get("token") ?? ""
  const [confirmOpen, setConfirmOpen] = useState(false)

  const {
    data: report,
    isLoading,
    error
  } = useQuery({
    queryKey: ["abuseReports", "complainant", reportId, token],
    queryFn: () => getAbuseReportWithToken(reportId, token),
    enabled: token.length > 0
  })
  const resolve = useMutation({
    mutationFn: () => resolveAbuseReportWithToken(reportId, token),
    onError: () => toast.error(t("resolveFailed"))
  })

  if (!token) {
    return (
      <Message title={t("noLinkTitle")} description={t("noLinkDescription")} />
    )
  }
  // Closing replaces the link's token, so nothing more can be read with it.
  if (resolve.isSuccess) {
    return (
      <Message
        icon={CheckCircleIcon}
        title={t("closedTitle")}
        description={t("closedDescription")}
      />
    )
  }
  if (isLoading) {
    return (
      <section className="ks-cell">
        <div className="grid justify-items-center px-6 py-40">
          <Loader aria-label={tCommon("loading")} />
        </div>
      </section>
    )
  }
  if (error || !report) {
    return (
      <Message
        title={t("notFoundTitle")}
        description={t("notFoundDescription")}
      />
    )
  }
  // The API takes no messages on a closed report, and shows none either.
  const group = abuseGroup(report.status, report.statusCode)
  const closed = group === "resolved" || group === "closed"

  return (
    <>
      <section className="ks-cell ks-app-top">
        <div className="ks-app-head">
          <div className="grid max-w-[64ch] gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-3xl font-semibold text-balance">
                {tAccount("abuse.report")}
              </h1>
              {UNDER_INVESTIGATION.includes(report.statusCode) ? (
                <AbuseGroupBadge group="open" />
              ) : (
                <AbuseStatusBadge
                  status={report.status}
                  statusCode={report.statusCode}
                />
              )}
            </div>
            <p className="ks-tagline">
              {closed
                ? t.rich("introClosed", {
                    email: (address) => (
                      <Link href={`mailto:${address}`}>{address}</Link>
                    )
                  })
                : t("intro")}
            </p>
            <Link
              href={kumoRoutes.policy("content-abuse-policy")}
              className="w-fit"
            >
              {t("policyLink")}
            </Link>
          </div>
          {report.statusCode === WAITING_FOR_RESPONSE && (
            <Button
              variant="primary"
              icon={CheckIcon}
              onClick={() => setConfirmOpen(true)}
            >
              {t("resolve")}
            </Button>
          )}
        </div>
      </section>

      <section className="ks-cell ks-app-body">
        <div className="ks-app-main">
          <AppRow title={tAccount("abuse.timeline")}>
            <AbuseTimeline entries={report.timeline ?? []} />
          </AppRow>
          <AppRow title={t("yourReport")}>
            <p className="ks-prose rounded-lg bg-kumo-tint px-4 py-3 wrap-anywhere whitespace-pre-wrap">
              {report.description || tAccount("abuse.noDescription")}
            </p>
          </AppRow>
          {!closed && (
            <section className="ks-app-row">
              <Comments
                commentType="abuseReportComplainant"
                relId={report.id}
                enableVoting={false}
                enableReplies={false}
                title={t("messages")}
                authToken={token}
              />
            </section>
          )}
        </div>
        <aside className="ks-app-aside">
          <div className="ks-app-stick">
            <h2 className="ks-app-row-title">{tCommon("details")}</h2>
            <Details report={report} />
          </div>
        </aside>
      </section>

      <Dialog.Root
        open={confirmOpen}
        onOpenChange={(open) => {
          // Stays put while the request is in flight.
          if (!resolve.isPending) setConfirmOpen(open)
        }}
      >
        <Dialog className="grid gap-5 px-6 py-5">
          <div className="grid gap-1.5">
            <Dialog.Title className="text-lg font-semibold">
              {t("resolveTitle")}
            </Dialog.Title>
            <Dialog.Description className="text-kumo-subtle">
              {t("resolveDescription")}
            </Dialog.Description>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={resolve.isPending}
              onClick={() => setConfirmOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              variant="primary"
              loading={resolve.isPending}
              onClick={() => resolve.mutate()}
            >
              {t("resolve")}
            </Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </>
  )
}
