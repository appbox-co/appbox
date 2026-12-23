"use client"

import { use, useCallback, useEffect, useState } from "react"
/* eslint-disable @next/next/no-img-element */
import { useTranslations } from "next-intl"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  Loader2,
  Package,
  Server,
  Star
} from "lucide-react"
import { toast } from "sonner"
import { isContainerWebApp, type CustomField } from "@/api/apps/app-store"
import { useAppDetail, useAppVersions } from "@/api/apps/hooks/use-app-store"
import { useCylo } from "@/api/cylos/hooks/use-cylos"
import {
  useInstalledApp,
  useRevealInstalledAppCustomField
} from "@/api/installed-apps/hooks/use-installed-apps"
import {
  INSTALL_DISPATCH_WINDOW_MS,
  installRemovableAt
} from "@/api/installed-apps/installed-apps"
import { withMigrationStatus } from "@/api/installed-apps/migration-status"
import {
  usePinApp,
  usePinnedApps,
  useUnpinApp
} from "@/api/pinned-apps/hooks/use-pinned-apps"
import { StatusCell } from "@/components/dashboard/data-table/data-table-cells"
import { HistoryBackButton } from "@/components/dashboard/navigation/history-back-button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  isLaunchWeekEnabled,
  isNextLaunchWeekEnabled
} from "@/config/launch-week-flags"
import { WS_EVENTS, WS_SERVER_EVENTS } from "@/constants/events"
import { queryKeys } from "@/constants/query-keys"
import { ROUTES } from "@/constants/routes"
import { isFieldVisible } from "@/lib/dynamic-form"
import { cn, formatDate } from "@/lib/utils"
import type {
  DomainChangedData,
  JobProgressData,
  NotificationCreatedData
} from "@/lib/websocket/types"
import { useAuth } from "@/providers/auth-provider"
import { useWebSocket } from "@/providers/websocket-provider"
import { AppActions } from "./_components/app-actions"
import { AppAlerts } from "./_components/app-alerts"
import { AppConsoleTab } from "./_components/app-console-tab"
import { AppDevPanel } from "./_components/app-dev-panel"
import { AppStats } from "./_components/app-stats"
import { BoostCard } from "./_components/boost-card"
import { CustomDomainsCard } from "./_components/custom-domains-card"
import { CustomTablesCard } from "./_components/custom-tables-card"
import { PortAssignmentsTab } from "./_components/port-assignments-tab"
import { RedirectsCard } from "./_components/redirects-card"

const ICON_BASE_URL = "https://api.appbox.co/assets/images/apps/icons/"

/* -------------------------------------------------------------------------- */
/*  Skeleton                                                                   */
/* -------------------------------------------------------------------------- */

function DetailSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-32 rounded bg-muted" />
      <div className="flex items-start gap-6">
        <div className="size-20 rounded-2xl bg-muted" />
        <div className="space-y-3 flex-1">
          <div className="h-7 w-48 rounded bg-muted" />
          <div className="h-5 w-24 rounded-full bg-muted" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl border bg-muted" />
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Info Card                                                                  */
/* -------------------------------------------------------------------------- */

function InfoCard({
  icon,
  label,
  value,
  href,
  className
}: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  href?: string
  className?: string
}) {
  return (
    <Card className={cn("min-w-0 overflow-hidden", className)}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="text-muted-foreground/80 mt-0.5 shrink-0">{icon}</div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            {href ? (
              <Link
                href={href}
                className="mt-0.5 inline-flex max-w-full items-center gap-1 break-all text-sm font-semibold text-primary hover:underline underline-offset-4"
              >
                <span className="min-w-0 break-all">{value}</span>
                <ExternalLink className="size-3 shrink-0 opacity-60" />
              </Link>
            ) : (
              <p className="mt-0.5 wrap-break-word text-sm font-semibold">
                {value}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/*  Custom Field Item                                                          */
/* -------------------------------------------------------------------------- */

const HIDDEN_TYPES = new Set(["hidden", "spacer"])
const PASSWORD_TYPES = new Set([
  "password",
  "passwordAlphaNumeric",
  "complexPassword",
  "generatedPassword"
])
const URL_TYPES = new Set(["externalURL", "clientURL"])

function isPasswordLikeCustomField(
  key: string,
  label: string,
  fieldType: string
): boolean {
  return (
    PASSWORD_TYPES.has(fieldType) ||
    key.toLowerCase().includes("password") ||
    label.toLowerCase().includes("password")
  )
}

function CustomFieldItem({
  label,
  value,
  isSensitive,
  isRevealable,
  isUrl,
  isSwitch,
  menuItems,
  revealedValue,
  isRevealing,
  onReveal
}: {
  label: string
  value: string
  isSensitive: boolean
  isRevealable: boolean
  isUrl?: boolean
  isSwitch?: boolean
  menuItems?: Record<string, string>
  revealedValue?: string
  isRevealing?: boolean
  onReveal?: () => Promise<string | undefined>
}) {
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const t = useTranslations("appboxmanager.appDetail")

  const getSensitiveValue = async (): Promise<string | undefined> => {
    if (!isSensitive) return value
    if (!isRevealable) return undefined
    if (revealedValue !== undefined) return revealedValue
    return onReveal?.()
  }

  const handleCopy = async () => {
    const copyValue = await getSensitiveValue()
    if (copyValue === undefined) {
      return
    }

    navigator.clipboard.writeText(copyValue)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleToggleReveal = async () => {
    if (revealed) {
      setRevealed(false)
      return
    }

    const nextValue = await getSensitiveValue()
    if (nextValue !== undefined) {
      setRevealed(true)
    }
  }

  let displayValue = value
  if (isSwitch) {
    displayValue =
      value === "1" || value === "true"
        ? t("customFieldEnabled")
        : t("customFieldDisabled")
  } else if (menuItems) {
    displayValue = menuItems[value] ?? value
  }

  return (
    <div className="relative min-w-0 rounded-lg bg-muted/50 px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-0.5 flex items-center gap-2">
        {isUrl && value ? (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 flex-1 break-all text-sm font-medium text-primary hover:underline underline-offset-4"
          >
            {displayValue}
          </a>
        ) : (
          <p className="min-w-0 flex-1 break-all text-sm font-medium">
            {isSensitive && !revealed
              ? "••••••••••"
              : isSensitive && revealedValue !== undefined
                ? revealedValue
                : displayValue}
          </p>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {isUrl && value && (
            <a
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
              title={t("openLink")}
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
          {isSensitive && isRevealable && (
            <button
              type="button"
              onClick={() => void handleToggleReveal()}
              disabled={isRevealing}
              className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
              title={revealed ? t("hide") : t("show")}
            >
              {isRevealing ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : revealed ? (
                <EyeOff className="size-3.5" />
              ) : (
                <Eye className="size-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={isSensitive && isRevealable && isRevealing}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
            title={t("copy")}
          >
            {copied ? (
              <Check className="size-3.5 text-green-500" />
            ) : (
              <Copy className="size-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

interface InstalledAppDetailPageProps {
  params: Promise<{ id: string; locale: string }>
}

const TRANSITIONAL_STATUSES = new Set([
  "installing",
  "updating",
  "deleting",
  "migrating"
])
// Only force the "Not enough data" graph overlay when the container doesn't
// exist yet. Updating/deleting containers have live history worth showing.
const NO_STATS_STATUSES = new Set(["installing"])
const HISTORY_KEY = "appbox.backHistory.v1"

interface HistoryEntry {
  href: string
  label: string
  ts: number
}

function stripQueryAndHash(href: string): string {
  return href.split("#")[0].split("?")[0]
}

function pruneInstalledAppFromHistory(appInstanceId: number) {
  if (typeof window === "undefined") return

  try {
    const raw = sessionStorage.getItem(HISTORY_KEY)
    if (!raw) return

    const parsed = JSON.parse(raw) as HistoryEntry[]
    if (!Array.isArray(parsed)) return

    const targetSuffix = `/appboxmanager/installedapps/${appInstanceId}`
    const filtered = parsed.filter((entry) => {
      if (!entry || typeof entry.href !== "string") return false
      return !stripQueryAndHash(entry.href).endsWith(targetSuffix)
    })

    sessionStorage.setItem(HISTORY_KEY, JSON.stringify(filtered))
  } catch {
    // Ignore malformed history payloads and continue normal navigation.
  }
}

export default function InstalledAppDetailPage({
  params
}: InstalledAppDetailPageProps) {
  const { id } = use(params)
  const appId = Number(id)
  const t = useTranslations("appboxmanager.appDetail")
  const router = useRouter()
  const { isAdmin } = useAuth()

  const queryClient = useQueryClient()

  const { data: app, isLoading, error } = useInstalledApp(appId)
  const { data: cylo, isLoading: cyloLoading } = useCylo(app?.cylo_id ?? 0)
  const { data: appVersions } = useAppVersions(app?.app_id ?? 0)
  // The instance payload has no IsWebApp, so read it from the catalog app,
  // and only once redirects are open to this user.
  const redirectsEnabled = isNextLaunchWeekEnabled("day_2", isAdmin)
  const { data: catalogApp } = useAppDetail(
    redirectsEnabled ? (app?.app_id ?? 0) : 0
  )
  const revealCustomFieldMutation = useRevealInstalledAppCustomField(appId)
  const [revealedCustomFieldValues, setRevealedCustomFieldValues] = useState<
    Record<string, string>
  >({})
  const [revealingCustomFieldKey, setRevealingCustomFieldKey] = useState<
    string | null
  >(null)

  const { data: pinnedApps } = usePinnedApps(app?.cylo_id)
  const pinMutation = usePinApp()
  const unpinMutation = useUnpinApp(app?.cylo_id)

  const isPinned = pinnedApps?.some((p) => p.app_instance_id === appId)
  const isPinPending = pinMutation.isPending || unpinMutation.isPending

  const getCustomFieldRevealKey = useCallback(
    (fieldId: number) => `${appId}:${fieldId}`,
    [appId]
  )

  const revealCustomField = useCallback(
    async (fieldId: number) => {
      const revealKey = getCustomFieldRevealKey(fieldId)
      if (revealedCustomFieldValues[revealKey] !== undefined) {
        return revealedCustomFieldValues[revealKey]
      }

      setRevealingCustomFieldKey(revealKey)
      try {
        const value = await revealCustomFieldMutation.mutateAsync({ fieldId })
        setRevealedCustomFieldValues((prev) => ({
          ...prev,
          [revealKey]: value
        }))

        return value
      } catch {
        toast.error(t("customTablesRevealFailed"))
        return undefined
      } finally {
        setRevealingCustomFieldKey(null)
      }
    },
    [
      getCustomFieldRevealKey,
      revealCustomFieldMutation,
      revealedCustomFieldValues,
      t
    ]
  )

  /* ── Live job state — managed directly from WS events and dev panel ── */
  const [job, setJob] = useState<JobProgressData | undefined>(undefined)

  const { connectToServer, disconnectFromServer, subscribe, unsubscribe, on } =
    useWebSocket()

  /* Subscribe to instance channel on the server WS */
  useEffect(() => {
    if (!app) return
    if (app.server_name) {
      connectToServer(app.server_name)
    }
    // migration.progress for cylo details is routed on central WS via cylo:<id>
    subscribe(`cylo:${app.cylo_id}`)
    subscribe(`instance:${appId}`)
    // Server-side job lifecycle events are broadcast on this channel.
    subscribe("instance_events")
    return () => {
      unsubscribe(`cylo:${app.cylo_id}`)
      unsubscribe(`instance:${appId}`)
      unsubscribe("instance_events")
      if (app.server_name) {
        disconnectFromServer(app.server_name)
      }
    }
  }, [
    app,
    appId,
    connectToServer,
    disconnectFromServer,
    subscribe,
    unsubscribe
  ])

  /* Handle job events directly — no TanStack Query cache in the loop */
  const handleJobStarted = useCallback(
    (data: JobProgressData) => {
      if (Number(data.instance_id) === appId) {
        setJob(data)
      }
    },
    [appId]
  )

  const handleJobProgress = useCallback(
    (data: JobProgressData) => {
      if (Number(data.instance_id) === appId) {
        setJob(data)
      }
    },
    [appId]
  )

  const handleJobDone = useCallback(
    (data: { instance_id: number | string }) => {
      if (Number(data.instance_id) !== appId) return
      setJob(undefined)
      // Refetch to pick up updated custom fields; status arrives via instance.state
      queryClient.invalidateQueries({
        queryKey: queryKeys.installedApps.detail(appId)
      })
      queryClient.refetchQueries({
        queryKey: queryKeys.installedApps.detail(appId),
        type: "active"
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.installedApps.all })
    },
    [appId, queryClient]
  )

  const handleNotification = useCallback(
    (msg: { data: unknown }) => {
      const notif = msg.data as NotificationCreatedData
      if (notif.type !== "instance" || Number(notif.relid) !== appId) return

      if (notif.action === "removed") {
        pruneInstalledAppFromHistory(appId)
        router.push(app ? ROUTES.APPBOX_DETAIL(app.cylo_id) : ROUTES.APPBOXES)
        return
      }

      // "add" = install complete, "updated" = update complete — cylo-api has committed its flag
      // changes at this point, so refetch to clear the transitional banner and load custom fields.
      if (notif.action === "add" || notif.action === "updated") {
        queryClient.invalidateQueries({
          queryKey: queryKeys.installedApps.detail(appId)
        })
        queryClient.refetchQueries({
          queryKey: queryKeys.installedApps.detail(appId),
          type: "active"
        })
        queryClient.invalidateQueries({ queryKey: queryKeys.installedApps.all })
      }
    },
    [appId, app, router, queryClient]
  )

  const handleCustomTableChanged = useCallback(
    (msg: { data: unknown }) => {
      const payload = msg.data as { instance_id?: number | string }
      if (Number(payload?.instance_id) !== appId) return

      // Refresh both table definitions and row datasets when another client
      // mutates custom-table rows for this instance.
      queryClient.invalidateQueries({
        queryKey: queryKeys.customTables.byInstance(appId)
      })
      queryClient.invalidateQueries({
        queryKey: ["customTables", "instance", appId]
      })
    },
    [appId, queryClient]
  )

  const handleDomainChanged = useCallback(
    (msg: { data: unknown }) => {
      const payload = msg.data as DomainChangedData
      if (Number(payload.instance_id) !== appId) return

      queryClient.invalidateQueries({
        queryKey: queryKeys.domains.byInstance(appId)
      })
    },
    [appId, queryClient]
  )

  useEffect(() => {
    const unsubs = [
      on(WS_SERVER_EVENTS.JOB_STARTED, (msg) =>
        handleJobStarted(msg.data as JobProgressData)
      ),
      on(WS_SERVER_EVENTS.JOB_PROGRESS, (msg) =>
        handleJobProgress(msg.data as JobProgressData)
      ),
      on(WS_SERVER_EVENTS.JOB_COMPLETED, (msg) =>
        handleJobDone(msg.data as { instance_id: number | string })
      ),
      on(WS_SERVER_EVENTS.JOB_FAILED, (msg) =>
        handleJobDone(msg.data as { instance_id: number | string })
      ),
      on(WS_EVENTS.NOTIFICATION_CREATED, handleNotification),
      on(WS_EVENTS.CUSTOM_TABLE_CHANGED, handleCustomTableChanged),
      on(WS_EVENTS.DOMAIN_CHANGED, handleDomainChanged)
    ]
    return () => unsubs.forEach((u) => u())
  }, [
    on,
    handleJobStarted,
    handleJobProgress,
    handleJobDone,
    handleNotification,
    handleCustomTableChanged,
    handleDomainChanged
  ])

  /* An install that outlived its dispatch window may be uninstalled. Re-render
     when the window closes so Uninstall appears without a reload. */
  const removableAt = app ? installRemovableAt(app) : null
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (removableAt === null) return
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, removableAt - Date.now())
    )
    return () => clearTimeout(timer)
  }, [removableAt])

  const togglePin = () => {
    if (!app) return
    if (isPinned) {
      unpinMutation.mutate(app.id)
    } else {
      pinMutation.mutate({ app_instance_id: app.id, cylo_id: app.cylo_id })
    }
  }

  const backHref = app ? ROUTES.APPBOX_DETAIL(app.cylo_id) : ROUTES.APPBOXES
  const backLabel = cylo?.name ? cylo.name : t("backToAppbox")
  const backLabelLoading = cyloLoading

  if (isLoading) return <DetailSkeleton />

  if (error || !app) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Package className="size-12 text-muted-foreground/50" />
        <h2 className="mt-4 text-lg font-semibold">{t("notFound")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("notFoundDescription")}
        </p>
        <Button variant="outline" className="mt-4" asChild>
          <Link href={ROUTES.INSTALLED_APPS}>
            <ArrowLeft className="mr-2 size-4" />
            {t("backToInstalledApps")}
          </Link>
        </Button>
      </div>
    )
  }

  const availableVersions =
    app.available_versions && app.available_versions.length > 0
      ? app.available_versions
      : (appVersions ?? [])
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
    cylo?.status !== "suspended" &&
    effectiveStatus === "installing" &&
    removableAt !== null &&
    now >= removableAt
  const appForActions = {
    ...effectiveApp,
    available_versions: availableVersions
  }
  const upgradeUrl = cylo?.whmcs_serviceid
    ? `https://billing.appbox.co/upgrade.php?type=package&id=${cylo.whmcs_serviceid}`
    : null
  const isVmApp = app.app_type === "vm"
  const isVmFeatureEnabled = isLaunchWeekEnabled("day_3", isAdmin)
  const customDescription =
    (
      app.custom_field_postinstall_description ?? app.custom_description
    )?.trim() ?? ""

  return (
    <div className="min-w-0 space-y-6 overflow-x-hidden">
      {/* Back button */}
      <HistoryBackButton
        fallbackHref={backHref}
        fallbackLabel={backLabel}
        currentLabel={app.display_name}
        anonymizeLabelSingleWord
        loading={backLabelLoading}
      />

      {/* App header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        {/* Icon */}
        <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-muted shadow-sm ring-1 ring-border/50">
          {app.icon_image ? (
            <img
              src={`${ICON_BASE_URL}${app.icon_image}`}
              alt={app.display_name}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <Package className="size-8 text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Name + status */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 wrap-break-word text-2xl font-bold">
              {app.display_name}
            </h1>
            <button
              onClick={togglePin}
              disabled={isPinPending}
              className="text-muted-foreground transition-colors hover:text-amber-500 disabled:opacity-50"
              title={isPinned ? t("unpinApp") : t("pinApp")}
            >
              {isPinPending ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Star
                  className={cn(
                    "size-5",
                    isPinned && "fill-amber-500 text-amber-500"
                  )}
                />
              )}
            </button>
          </div>
          <div className="flex items-center gap-3">
            <StatusCell status={effectiveStatus} />
            <Link
              href={ROUTES.APP_STORE_APP(app.app_id)}
              className="text-sm text-muted-foreground hover:text-primary hover:underline underline-offset-4 transition-colors"
            >
              {app.version}
            </Link>
          </div>
        </div>
      </div>

      {/* State alert banners: suspended appbox or transitional app state */}
      <AppAlerts app={app} cylo={cylo} job={job} showPayloadMessage={false} />

      {app.status === "failed" && (
        <Alert variant="destructive">
          <AlertTitle>{t("installFailedTitle")}</AlertTitle>
          <AlertDescription>
            {app.install_failed_reason ? `${app.install_failed_reason} ` : null}
            {t("installFailedDescription")}
          </AlertDescription>
        </Alert>
      )}

      {isInstallRemovable && (
        <Alert>
          <AlertTitle>{t("installStalledTitle")}</AlertTitle>
          <AlertDescription>
            {t("installStalledDescription", {
              minutes: INSTALL_DISPATCH_WINDOW_MS / 60_000
            })}
          </AlertDescription>
        </Alert>
      )}

      {/* Actions — shown only when app and appbox are operational, or when
          the only thing left to do is remove a stalled install */}
      {actionsAvailable || isStartRecoverable || isInstallRemovable ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t("actions")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <AppActions
                app={appForActions}
                startOnlyActionable={isStartRecoverable}
                uninstallOnly={isInstallRemovable}
              />
              {upgradeUrl && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full sm:ml-auto sm:w-auto"
                >
                  <a
                    href={upgradeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Upgrade
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t("actions")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {t("actionsUnavailable")}
            </p>
          </CardContent>
        </Card>
      )}

      {isLaunchWeekEnabled("day_2", isAdmin) && app.use_boost_system === 1 && (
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

      <Tabs defaultValue="overview" className="min-w-0">
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="overview">{t("tabOverview")}</TabsTrigger>
          <TabsTrigger value="ports">{t("tabPorts")}</TabsTrigger>
          {isVmApp && isVmFeatureEnabled && (
            <TabsTrigger value="console">{t("tabConsole")}</TabsTrigger>
          )}
        </TabsList>

        {/* Overview tab */}
        <TabsContent value="overview" className="mt-6 space-y-6">
          {/* Info grid */}
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{t("appInfo")}</h2>
              {app.documentation_url && (
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={app.documentation_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <HelpCircle className="mr-1.5 size-3.5" />
                    Documentation
                    <ExternalLink className="ml-1.5 size-3 opacity-60" />
                  </a>
                </Button>
              )}
            </div>
            {customDescription && (
              <div className="mb-4 rounded-xl border border-blue-200/60 bg-blue-50/60 p-4 dark:border-blue-500/20 dark:bg-blue-950/30">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700/90 dark:text-blue-300/80">
                  {t("appNote")}
                </p>
                <p className="mt-1 whitespace-pre-line wrap-break-word text-sm leading-6 text-blue-900 dark:text-blue-200/90">
                  {customDescription}
                </p>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <InfoCard
                icon={<Package className="size-4" />}
                label={t("version")}
                value={app.version}
                href={ROUTES.APP_STORE_APP(app.app_id)}
              />
              <InfoCard
                icon={<Calendar className="size-4" />}
                label={t("installDate")}
                value={formatDate(app.install_date)}
              />
              <InfoCard
                icon={<Layers className="size-4" />}
                label={t("cylo")}
                value={<span data-anonymize-single>{app.cylo_name}</span>}
                href={ROUTES.APPBOX_DETAIL(app.cylo_id)}
              />
              <InfoCard
                icon={<Server className="size-4" />}
                label={t("server")}
                value={app.server_name}
              />
            </div>
          </div>

          {/* Custom fields — hidden during transitional states as template vars aren't populated yet */}
          {!TRANSITIONAL_STATUSES.has(effectiveStatus) &&
            app.custom_fields &&
            (() => {
              const fieldsObj = app.custom_fields as Record<string, CustomField>
              const fieldValues = Object.fromEntries(
                Object.entries(fieldsObj).map(([key, field]) => [
                  key,
                  field.defaultValue == null ? "" : String(field.defaultValue)
                ])
              )
              const entries = Object.entries(fieldsObj).filter(([, field]) =>
                isFieldVisible(field, fieldValues)
              )
              if (entries.length === 0) return null
              return (
                <Card className="min-w-0 overflow-hidden">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      {t("customFields")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                      {entries.map(([key, value]) => {
                        let label = key
                        let displayValue = ""
                        let fieldType = "text"
                        let menuItems: Record<string, string> | undefined
                        let fieldId: number | undefined
                        let isSensitive = false
                        let isRevealable = false

                        if (value && typeof value === "object") {
                          const field = value as CustomField
                          label = field.label ?? key
                          displayValue = String(field.defaultValue ?? "")
                          fieldType = field.type ?? "text"
                          fieldId = field.fieldId
                          isSensitive = Boolean(field.sensitive)
                          isRevealable = Boolean(field.revealable)
                          if (
                            field.params?.menuItems &&
                            typeof field.params.menuItems === "object"
                          ) {
                            menuItems = field.params.menuItems as Record<
                              string,
                              string
                            >
                          }
                        } else {
                          displayValue = String(value ?? "")
                        }

                        if (HIDDEN_TYPES.has(fieldType)) return null
                        if (!displayValue && !URL_TYPES.has(fieldType))
                          return null

                        const isPassword = isPasswordLikeCustomField(
                          key,
                          label,
                          fieldType
                        )
                        isSensitive = isSensitive || isPassword
                        isRevealable =
                          isRevealable ||
                          (isPassword && typeof fieldId === "number")
                        const isUrl = URL_TYPES.has(fieldType)
                        const isSwitch = fieldType === "switch"
                        const revealKey =
                          typeof fieldId === "number"
                            ? getCustomFieldRevealKey(fieldId)
                            : null

                        return (
                          <CustomFieldItem
                            key={key}
                            label={label}
                            value={displayValue}
                            isSensitive={isSensitive}
                            isRevealable={
                              isRevealable && typeof fieldId === "number"
                            }
                            isUrl={isUrl}
                            isSwitch={isSwitch}
                            menuItems={menuItems}
                            revealedValue={
                              revealKey
                                ? revealedCustomFieldValues[revealKey]
                                : undefined
                            }
                            isRevealing={revealingCustomFieldKey === revealKey}
                            onReveal={
                              typeof fieldId === "number"
                                ? () => revealCustomField(fieldId)
                                : undefined
                            }
                          />
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              )
            })()}

          {/* Custom app data tables */}
          {app.state === 1 && app.enabled && (
            <CustomTablesCard appId={app.id} />
          )}

          {/* Performance charts — docker apps only */}
          {!isVmApp && (
            <AppStats
              app={app}
              transitional={NO_STATS_STATUSES.has(effectiveStatus)}
            />
          )}

          {/* Custom domains table */}
          {isLaunchWeekEnabled("day_4", isAdmin) &&
            app.multiple_domains === 1 && (
              <CustomDomainsCard
                appId={app.id}
                cyloId={app.cylo_id}
                appState={app.state}
                appEnabled={app.enabled}
                isVmApp={isVmApp}
              />
            )}

          {redirectsEnabled && catalogApp && isContainerWebApp(catalogApp) && (
            <RedirectsCard
              appId={app.id}
              appOwnerId={app.user_id}
              cyloId={app.cylo_id}
              appState={app.state}
              appEnabled={app.enabled}
            />
          )}

          <AppDevPanel appId={appId} onJobChange={setJob} />
        </TabsContent>

        {/* Ports tab */}
        <TabsContent value="ports" className="mt-6 min-w-0">
          <PortAssignmentsTab serverName={app.server_name} instanceId={appId} />
        </TabsContent>

        {/* VM console tab */}
        {isVmApp && isVmFeatureEnabled && (
          <TabsContent value="console" className="mt-6">
            <AppConsoleTab
              instanceId={appId}
              serverName={app.server_name}
              appState={app.state}
              appEnabled={app.enabled}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
