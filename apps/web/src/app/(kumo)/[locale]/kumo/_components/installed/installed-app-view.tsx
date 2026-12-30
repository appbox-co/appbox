"use client"

import { useLocale, useTranslations } from "next-intl"
import {
  Button,
  Empty,
  Link as KumoLink,
  LinkButton,
  Tabs,
  Tooltip
} from "@cloudflare/kumo"
import {
  ArrowSquareOutIcon,
  PackageIcon,
  StarIcon
} from "@phosphor-icons/react"
import type { AppVersion } from "@/api/apps/app-store"
import type { CyloDetail } from "@/api/cylos/cylos"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { withMigrationStatus } from "@/api/installed-apps/migration-status"
import {
  isLaunchWeekEnabled,
  isNextLaunchWeekEnabled
} from "@/config/launch-week-flags"
import { Link } from "@/i18n/routing"
import type { JobProgressData } from "@/lib/websocket/types"
import { useAuth } from "@/providers/auth-provider"
import { ShellBar } from "../app-shell"
import { Markdown } from "../appstore/markdown"
import { AppPortsWithDedicatedIpv4 } from "../dedicated-ipv4/app-ports"
import { DedicatedIpv4Section } from "../dedicated-ipv4/dedicated-ipv4-section"
import { canHoldAddress } from "../dedicated-ipv4/logic"
import { useDedicatedIpv4ForAppbox } from "../dedicated-ipv4/use-dedicated-ipv4-enabled"
import { kumoRoutes } from "../kumo-routes"
import { EMPTY_IN_CARD, upgradeUrl, type Loadable } from "../shared"
import { host } from "../site-apps/trust-row"
import { AppIcon } from "../ui/app-icon"
import { DetailRow } from "../ui/detail-row"
import { Panel } from "../ui/panel"
import { ViewSkeleton } from "../ui/skeletons"
import { useTabParam } from "../use-tab-param"
import { AppActions } from "./app-actions"
import { AppAlerts } from "./app-alerts"
import { AppConsole } from "./app-console"
import { AppStats } from "./app-stats"
import { BoostCard } from "./boost-card"
import { CustomDomains } from "./custom-domains"
import { CustomFields } from "./custom-fields"
import { CustomTables } from "./custom-tables"
import { InstanceStatusBadge } from "./instance-controls"
import { PortAssignments } from "./port-assignments"
import { Redirects } from "./redirects"

const TRANSITIONAL_STATUSES = new Set([
  "installing",
  "updating",
  "deleting",
  "migrating"
])
// Only force the "Not enough data" graph overlay when the container doesn't
// exist yet. Updating/deleting containers have live history worth showing.
const NO_STATS_STATUSES = new Set(["installing"])

export interface InstalledAppViewProps {
  app: Loadable<InstalledApp>
  /** The Appbox the app is on, once loaded. */
  cylo?: CyloDetail
  /** The catalogue's versions of this app, used when the install lists none of its own. */
  catalogueVersions?: AppVersion[]
  /** The job running on the app right now, if any. */
  job?: JobProgressData
  /** The install has run for so long that the app may be uninstalled. */
  installStalled: boolean
  pinned: boolean
  pinPending: boolean
  onTogglePin: () => void
  /** Fetches the real value of a sensitive custom field. Resolves undefined on failure. */
  onRevealField: (fieldId: number) => Promise<string | undefined>
}

const DEFAULT_TAB = "overview"

/**
 * One installed app: what state it is in, what can be done to it, and the
 * details needed to use it. Laid out like Cloudflare's Worker page: tabs and
 * the main actions in a band under the top bar, then cards in a main column
 * with a details column beside it.
 */
export function InstalledAppView({
  app: appState,
  cylo,
  catalogueVersions,
  job,
  installStalled,
  pinned,
  pinPending,
  onTogglePin,
  onRevealField
}: InstalledAppViewProps) {
  const t = useTranslations("appboxmanager.appDetail")
  const tk = useTranslations("kumo.installed")
  const tCommon = useTranslations("kumo.common")
  const tAll = useTranslations()
  const locale = useLocale()
  const { isAdmin } = useAuth()
  const dedicatedIpv4 = useDedicatedIpv4ForAppbox(
    appState.status === "ready" ? appState.data.cylo_id : undefined
  )
  const [activeTab, setActiveTab] = useTabParam(DEFAULT_TAB)

  if (appState.status === "loading") return <ViewSkeleton icon aside />

  if (appState.status === "error") {
    return (
      <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
        <Empty
          className={EMPTY_IN_CARD}
          icon={<PackageIcon size={40} />}
          title={t("notFound")}
          description={t("notFoundDescription")}
          contents={
            <LinkButton href={kumoRoutes.installedApps} variant="secondary">
              {t("backToInstalledApps")}
            </LinkButton>
          }
        />
      </div>
    )
  }

  const app = appState.data

  /* ── Derived state, unchanged from the older design ── */
  const availableVersions =
    app.available_versions && app.available_versions.length > 0
      ? app.available_versions
      : (catalogueVersions ?? [])
          .map((v) => ({
            id: v.id,
            version: v.version,
            created_at: v.created_at
          }))
          .filter((v) => v.id > 0 && v.version.length > 0)
  const effectiveApp = withMigrationStatus(app, cylo)
  const effectiveStatus = effectiveApp.status
  const isAppOperational = app.enabled && app.state === 1
  const isStartRecoverable =
    cylo?.status !== "suspended" &&
    !TRANSITIONAL_STATUSES.has(effectiveStatus) &&
    app.state === 0 &&
    !app.enabled
  const actionsAvailable =
    cylo?.status !== "suspended" &&
    !TRANSITIONAL_STATUSES.has(effectiveStatus) &&
    effectiveStatus !== "offline" &&
    isAppOperational
  const isInstallRemovable =
    installStalled &&
    cylo?.status !== "suspended" &&
    effectiveStatus === "installing"
  const appForActions = {
    ...effectiveApp,
    available_versions: availableVersions
  }
  const planUpgradeUrl = cylo?.whmcs_serviceid
    ? upgradeUrl(cylo.whmcs_serviceid)
    : null
  const isVmApp = app.app_type === "vm"
  const isVmFeatureEnabled = isLaunchWeekEnabled("day_3", isAdmin)
  const showConsole = isVmApp && isVmFeatureEnabled
  const customDescription =
    (
      app.custom_field_postinstall_description ?? app.custom_description
    )?.trim() ?? ""

  const tabs = [
    { value: "overview", label: t("tabOverview") },
    { value: "ports", label: t("tabPorts") },
    ...(showConsole ? [{ value: "console", label: t("tabConsole") }] : [])
  ]
  const tab = tabs.some((entry) => entry.value === activeTab)
    ? activeTab
    : DEFAULT_TAB
  const pinLabel = pinned ? tk("unpin") : tk("pin")

  return (
    <div className="grid grid-cols-1 gap-6">
      <ShellBar>
        <Tabs
          variant="segmented"
          tabs={tabs}
          value={tab}
          onValueChange={setActiveTab}
        />
        <div className="flex items-center gap-2">
          <Tooltip
            content={pinLabel}
            render={
              <Button
                shape="square"
                aria-label={tk(pinned ? "unpinNamed" : "pinNamed", {
                  name: app.display_name
                })}
                aria-pressed={pinned}
                loading={pinPending}
                icon={
                  <StarIcon
                    weight={pinned ? "fill" : "regular"}
                    className={pinned ? "text-kumo-warning" : undefined}
                  />
                }
                onClick={onTogglePin}
              />
            }
          />
          {app.domain && (
            <LinkButton
              href={`https://${app.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
              icon={ArrowSquareOutIcon}
            >
              {tk("openApp")}
            </LinkButton>
          )}
        </div>
      </ShellBar>

      <header className="flex items-start gap-4">
        <AppIcon
          icon={app.icon_image}
          name={app.display_name}
          className="size-14 rounded-xl text-lg"
        />
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="min-w-0 text-2xl font-semibold break-words">
              {app.display_name}
            </h1>
            <InstanceStatusBadge status={effectiveStatus} />
          </div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-kumo-subtle">
            {app.domain && (
              <>
                <a
                  href={`https://${app.domain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[0.9em] break-all text-kumo-subtle no-underline hover:text-kumo-default hover:underline"
                >
                  {app.domain}
                </a>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>
              {tk.rich("onAppbox", {
                name: app.cylo_name,
                appbox: (chunks) => (
                  <Link
                    href={kumoRoutes.appbox(app.cylo_id)}
                    className="font-medium text-kumo-default no-underline hover:underline"
                  >
                    {chunks}
                  </Link>
                )
              })}
            </span>
          </p>
        </div>
      </header>

      {/* Suspended Appbox, migration, low space, or a job in progress. */}
      <AppAlerts
        app={app}
        cylo={cylo}
        job={job}
        installStalled={isInstallRemovable}
        showPayloadMessage={false}
      />

      {tab === "overview" && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <Panel
              title={t("actions")}
              action={
                planUpgradeUrl &&
                (actionsAvailable || isStartRecoverable) && (
                  <KumoLink
                    href={planUpgradeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {tk("upgradePlan")}
                    <KumoLink.ExternalIcon />
                  </KumoLink>
                )
              }
            >
              {actionsAvailable || isStartRecoverable || isInstallRemovable ? (
                <AppActions
                  app={appForActions}
                  startOnlyActionable={isStartRecoverable}
                />
              ) : (
                <p
                  role={app.vm_control_pending ? "status" : undefined}
                  className="text-kumo-subtle"
                >
                  {t(
                    app.vm_control_pending
                      ? "vmControlPending"
                      : "actionsUnavailable"
                  )}
                </p>
              )}
            </Panel>

            {dedicatedIpv4 && canHoldAddress(app) && (
              <DedicatedIpv4Section scope={{ kind: "app", app }} />
            )}

            {customDescription && (
              <div className="grid grid-cols-1 gap-1 rounded-lg bg-kumo-tint px-4 py-3">
                <p className="font-medium">{t("appNote")}</p>
                <div className="wrap-anywhere text-kumo-subtle [&_:is(code,pre)]:bg-kumo-base">
                  <Markdown content={customDescription} keepLineBreaks />
                </div>
              </div>
            )}

            {/* Hidden while the app is in transition: its values are not filled in yet. */}
            {!TRANSITIONAL_STATUSES.has(effectiveStatus) && (
              <CustomFields
                fields={app.custom_fields}
                onReveal={onRevealField}
              />
            )}

            {app.state === 1 && app.enabled && <CustomTables appId={app.id} />}

            {/* Charts are for container apps only. */}
            {!isVmApp && (
              <AppStats
                app={app}
                transitional={NO_STATS_STATUSES.has(effectiveStatus)}
              />
            )}

            {isLaunchWeekEnabled("day_4", isAdmin) &&
              app.multiple_domains === 1 && (
                <CustomDomains
                  appId={app.id}
                  cyloId={app.cylo_id}
                  appState={app.state}
                  appEnabled={app.enabled}
                  isVmApp={isVmApp}
                />
              )}

            {isNextLaunchWeekEnabled("day_2", isAdmin) && (
              <Redirects
                appId={app.id}
                appOwnerId={app.user_id}
                catalogueAppId={app.app_id}
                cyloId={app.cylo_id}
                appState={app.state}
                appEnabled={app.enabled}
              />
            )}
          </div>

          <aside className="grid grid-cols-1 gap-4 lg:sticky lg:top-0">
            <Panel title={tCommon("details")}>
              <dl className="-my-2 divide-y divide-kumo-hairline">
                <DetailRow label={t("version")}>
                  <Link
                    href={kumoRoutes.appStoreApp(app.app_id)}
                    className="font-mono text-[0.9em] text-kumo-link"
                  >
                    {app.version || "—"}
                  </Link>
                </DetailRow>
                <DetailRow label={t("installDate")}>
                  <time dateTime={app.install_date} suppressHydrationWarning>
                    {new Date(app.install_date).toLocaleDateString(locale, {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </time>
                </DetailRow>
                <DetailRow label={t("cylo")}>
                  <Link
                    href={kumoRoutes.appbox(app.cylo_id)}
                    className="text-kumo-link"
                  >
                    {app.cylo_name}
                  </Link>
                </DetailRow>
                <DetailRow label={t("server")}>
                  <span className="font-mono text-[0.9em]">
                    {app.server_name}
                  </span>
                </DetailRow>
                <DetailRow label={tk("slotsTitle")}>{app.app_slots}</DetailRow>
                {app.documentation_url && (
                  <DetailRow label={tAll("site.navigation.documentation")}>
                    <KumoLink
                      href={app.documentation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {/* Our own guides are stored as a path, /docs/apps/... */}
                      {app.documentation_url.startsWith("/")
                        ? "appbox.co"
                        : host(app.documentation_url)}
                      <KumoLink.ExternalIcon />
                    </KumoLink>
                  </DetailRow>
                )}
              </dl>
            </Panel>

            {isLaunchWeekEnabled("day_2", isAdmin) &&
              app.use_boost_system === 1 && (
                <BoostCard
                  app={app}
                  whmcsServiceId={cylo?.whmcs_serviceid}
                  disabled={
                    !app.enabled ||
                    app.state !== 1 ||
                    cylo?.status === "suspended" ||
                    cylo?.is_migrating ||
                    TRANSITIONAL_STATUSES.has(effectiveStatus) ||
                    effectiveStatus === "offline"
                  }
                />
              )}
          </aside>
        </div>
      )}

      {tab === "ports" &&
        (dedicatedIpv4 ? (
          <AppPortsWithDedicatedIpv4 app={app} />
        ) : (
          <PortAssignments serverName={app.server_name} instanceId={app.id} />
        ))}

      {tab === "console" && showConsole && (
        <AppConsole
          instanceId={app.id}
          serverName={app.server_name}
          appState={app.state}
          appEnabled={app.enabled}
        />
      )}
    </div>
  )
}
