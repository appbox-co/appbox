"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import {
  Badge,
  Button,
  Empty,
  Link as KumoLink,
  LinkButton,
  SkeletonLine
} from "@cloudflare/kumo"
import {
  DownloadSimpleIcon,
  PackageIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  WarningIcon
} from "@phosphor-icons/react"
import {
  getEffectiveAppSlots,
  type AppStoreItem,
  type AppVersion
} from "@/api/apps/app-store"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { type MinimumPlan } from "../install/use-plan-restrictions"
import { kumoRoutes } from "../kumo-routes"
import { EMPTY_IN_CARD, type Loadable } from "../shared"
import { AppIcon } from "../ui/app-icon"
import { DetailRow } from "../ui/detail-row"
import { Panel } from "../ui/panel"
import { useDayFormat } from "../ui/short-date"
import { HIDDEN_CATEGORY_ID } from "./app-categories"
import { AppInstances, type InstanceAction } from "./app-instances"
import { AppScreenshots } from "./app-screenshots"
import { InstalledBadge } from "./app-store-cards"
import { Markdown } from "./markdown"
import { extractScreenshots } from "./screenshot-data"
import { VersionsTable } from "./versions-table"

export interface AppDetailViewProps {
  app: Loadable<AppStoreItem>
  versions: Loadable<AppVersion[]>
  /** The signed-in user's installs of this app. */
  instances: Loadable<InstalledApp[]>
  /** Set when none of the user's Appboxes may run this app. */
  minimumPlan?: MinimumPlan | null
  votePending?: boolean
  onVote: (direction: "up" | "down" | null) => void
  onInstall: () => void
  onInstanceAction: (action: InstanceAction, ids: number[]) => Promise<unknown>
  /** Comments section, supplied by the page. */
  comments?: ReactNode
}

/* -------------------------------------------------------------------------- */
/*  Pieces                                                                     */
/* -------------------------------------------------------------------------- */

function Versions({
  versions,
  fallbackSlots
}: {
  versions: Loadable<AppVersion[]>
  fallbackSlots: number
}) {
  const t = useTranslations("kumo.appstore")

  if (versions.status === "loading") {
    return (
      <div className="grid gap-3 p-4">
        <SkeletonLine className="h-2.5 w-1/3 rounded-full" />
        <SkeletonLine className="h-2.5 w-2/3 rounded-full" />
      </div>
    )
  }
  if (versions.status === "error" || versions.data.length === 0) {
    return <p className="px-5 py-4 text-kumo-subtle">{t("noVersions")}</p>
  }
  return (
    <VersionsTable versions={versions.data} fallbackSlots={fallbackSlots} />
  )
}

function DetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8">
      <div className="flex items-center gap-4">
        <SkeletonLine className="size-14 shrink-0 rounded-xl" />
        <div className="grid flex-1 gap-3">
          <SkeletonLine className="h-5 w-48 rounded-full" />
          <SkeletonLine className="h-2.5 w-64 rounded-full" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4 rounded-lg bg-kumo-base p-5 ring ring-kumo-hairline">
          <SkeletonLine className="h-2.5 w-full rounded-full" />
          <SkeletonLine className="h-2.5 w-5/6 rounded-full" />
          <SkeletonLine className="h-2.5 w-2/3 rounded-full" />
        </div>
        <div className="grid gap-4 rounded-lg bg-kumo-base p-5 ring ring-kumo-hairline">
          <SkeletonLine className="h-9 w-full rounded-lg" />
          <SkeletonLine className="h-2.5 w-1/2 rounded-full" />
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  View                                                                       */
/* -------------------------------------------------------------------------- */

export function AppDetailView({
  app: appState,
  versions,
  instances,
  minimumPlan,
  votePending = false,
  onVote,
  onInstall,
  onInstanceAction,
  comments
}: AppDetailViewProps) {
  const t = useTranslations("appstore")
  const tKumo = useTranslations("kumo.appstore")
  const tCommon = useTranslations("kumo.common")
  const formatDate = useDayFormat()

  if (appState.status === "loading") return <DetailSkeleton />

  if (appState.status === "error") {
    return (
      <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
        <Empty
          className={EMPTY_IN_CARD}
          icon={<PackageIcon size={40} />}
          title={tKumo("notFoundTitle")}
          description={tKumo("notFoundHint")}
          contents={
            <LinkButton href={kumoRoutes.appStore} variant="secondary">
              {tKumo("backToAppStore")}
            </LinkButton>
          }
        />
      </div>
    )
  }

  const app = appState.data
  const slots = getEffectiveAppSlots(app)
  const categories = (app.categories ?? []).filter(
    (category) => category.key !== HIDDEN_CATEGORY_ID
  )
  const screenshots = extractScreenshots(app.marketing_content)
  const installedCount =
    instances.status === "ready" ? instances.data.length : 0
  const upvoted = app.uservote === 1
  const downvoted = app.uservote === 0
  const disabled = app.enabled === 0
  const links = (
    [
      [tKumo("developerSite"), app.devsite],
      [tKumo("documentation"), app.documentation_url],
      [t("app.helpSupport"), app.helpsite]
    ] as const
  ).flatMap(([label, href]) => (href ? [{ label, href }] : []))

  return (
    <div className="grid grid-cols-1 gap-8">
      <header className="grid grid-cols-1 gap-4">
        <div className="flex items-start gap-4">
          <AppIcon
            icon={app.icon_image}
            name={app.display_name}
            className="size-14 rounded-xl text-lg"
          />
          <div className="grid min-w-0 gap-1.5">
            <h1 className="text-2xl font-semibold">{app.display_name}</h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="font-medium">{app.publisher}</span>
              {categories.map((category) => (
                <Badge key={category.key} variant="outline">
                  {category.label}
                </Badge>
              ))}
              {app.featured === 1 && (
                <Badge variant="blue">{tKumo("featured")}</Badge>
              )}
              <InstalledBadge count={installedCount} />
            </div>
          </div>
        </div>
        {app.short_description && (
          <p className="max-w-prose text-kumo-subtle">
            {app.short_description}
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 grid-cols-1 gap-6">
          {/* Screenshots lead the page, as they do in other app stores. */}
          <AppScreenshots
            key={app.id}
            images={screenshots}
            appName={app.display_name}
          />

          <Panel title={tKumo("about")}>
            <Markdown content={app.description} />
          </Panel>

          <Panel
            title={t("app.versions")}
            count={
              versions.status === "ready" ? versions.data.length : undefined
            }
            flush
          >
            <Versions versions={versions} fallbackSlots={slots} />
          </Panel>

          <Panel
            title={tKumo("yourInstalls")}
            count={instances.status === "ready" ? installedCount : undefined}
            flush
          >
            <AppInstances instances={instances} onAction={onInstanceAction} />
          </Panel>

          {comments}
        </div>

        {/* One sticky column on wide screens. On small ones its two halves
            split around the main column: Install first, so it is reachable
            without scrolling, then screenshots and the rest, then details. */}
        <aside className="contents lg:sticky lg:top-0 lg:grid lg:grid-cols-1 lg:gap-4">
          <div className="order-first grid gap-3 rounded-lg bg-kumo-base px-5 py-4 shadow-xs ring ring-kumo-line lg:order-none">
            <Button
              variant="primary"
              size="lg"
              // Kumo buttons do not centre their content when stretched.
              className="w-full justify-center"
              icon={DownloadSimpleIcon}
              disabled={disabled}
              onClick={onInstall}
            >
              {disabled ? t("app.disabled") : t("app.install")}
            </Button>
            <p className="text-center text-kumo-subtle">
              {tKumo("usesSlots", { count: slots })}
            </p>

            {minimumPlan && (
              // Not a Banner: its action sits beside the text, which is too
              // cramped in a column this narrow.
              <div className="grid gap-2.5 rounded-lg bg-kumo-warning-tint px-3.5 py-3">
                <div className="flex items-start gap-2">
                  <span className="flex h-lh shrink-0 items-center text-kumo-warning">
                    <WarningIcon weight="fill" size={16} />
                  </span>
                  <div className="grid gap-0.5">
                    <p className="font-medium">
                      {tKumo("minimumPlan", { plan: minimumPlan.name })}
                    </p>
                    <p className="text-kumo-subtle">
                      {tKumo("minimumPlanHint")}
                    </p>
                  </div>
                </div>
                {minimumPlan.upgradeUrl && (
                  <LinkButton
                    href={minimumPlan.upgradeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="secondary"
                    size="sm"
                    className="w-full justify-center"
                  >
                    {t("install.guard.upgradePackage")}
                  </LinkButton>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-kumo-hairline pt-3">
              <span className="text-kumo-subtle">{tKumo("rate")}</span>
              <span className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  aria-label={tKumo("upvoteLabel", { count: app.upvotes })}
                  aria-pressed={upvoted}
                  disabled={votePending}
                  icon={
                    <ThumbsUpIcon
                      weight={upvoted ? "fill" : "regular"}
                      className={upvoted ? "text-kumo-success" : undefined}
                    />
                  }
                  onClick={() => onVote(upvoted ? null : "up")}
                >
                  <span className="tabular-nums">{app.upvotes}</span>
                </Button>
                <Button
                  size="sm"
                  aria-label={tKumo("downvoteLabel", { count: app.downvotes })}
                  aria-pressed={downvoted}
                  disabled={votePending}
                  icon={
                    <ThumbsDownIcon
                      weight={downvoted ? "fill" : "regular"}
                      className={downvoted ? "text-kumo-danger" : undefined}
                    />
                  }
                  onClick={() => onVote(downvoted ? null : "down")}
                >
                  <span className="tabular-nums">{app.downvotes}</span>
                </Button>
              </span>
            </div>
          </div>

          <div className="order-last grid grid-cols-1 gap-4 lg:order-none">
            <Panel title={tCommon("details")}>
              <dl className="-my-2 divide-y divide-kumo-hairline">
                <DetailRow label={t("app.version")}>
                  <span className="font-mono text-[0.9em]">
                    {app.version || "—"}
                  </span>
                </DetailRow>
                <DetailRow label={tKumo("appSlots")}>{slots}</DetailRow>
                <DetailRow label={tKumo("publisher")}>
                  {app.publisher}
                </DetailRow>
                <DetailRow label={t("app.added")}>
                  {formatDate(app.created_at)}
                </DetailRow>
                <DetailRow label={tKumo("updated")}>
                  {formatDate(app.updated_at)}
                </DetailRow>
              </dl>
            </Panel>

            {links.length > 0 && (
              <Panel title={tKumo("resources")}>
                <ul className="grid list-none gap-2">
                  {links.map((link) => (
                    <li key={link.label}>
                      <KumoLink
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {link.label}
                        <KumoLink.ExternalIcon />
                      </KumoLink>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
