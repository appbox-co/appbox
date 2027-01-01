"use client"

import { useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { Banner, Button, Checkbox, Loader } from "@cloudflare/kumo"
import {
  ClockIcon,
  DesktopIcon,
  ListChecksIcon,
  PlugsConnectedIcon,
  PlugsIcon,
  ShieldCheckIcon,
  ShieldWarningIcon,
  WarningCircleIcon
} from "@phosphor-icons/react"
import { toast } from "sonner"
import { getApiKeyScopes, type ApiKeyScopeCatalog } from "@/api/account/account"
import { isRecentAuthError } from "@/api/account/reauth"
import { ApiError } from "@/api/client"
import {
  decideOAuthConsentRequest,
  type OAuthConsentRequest
} from "@/api/oauth/oauth"
// Pure rules shared with the older design's page.
import {
  groupScopes,
  includesHighRiskScope
} from "@/components/account/api-key-scopes"
import {
  apiErrorDetail,
  isAppScheme,
  isSignInRequired,
  loadConsent,
  safeClientRedirect,
  sendToLogin,
  type ConsentState
} from "@/lib/auth/oauth-consent"
import { RecentAuthDialog } from "../account/recent-auth-dialog"
import {
  HigherRisk,
  ScopePicker,
  ScopesHeading,
  scopesHintId,
  ScopeWarning,
  type ScopeMessages
} from "../account/scope-picker"
import type { Loadable } from "../shared"
import { DetailRow } from "../ui/detail-row"
import { Connection, ConnectionStatus } from "./status"

const SCOPES_ID = "oauth-consent"

const CODE = "font-mono text-[0.9em] break-all"

/**
 * The scopes the app asked for, to untick what it doesn't need. A scope the
 * catalog doesn't list is shown by its own name.
 */
function RequestedScopes({
  requested,
  catalog,
  messages,
  value,
  onChange,
  onShowAll,
  disabled
}: {
  requested: string[]
  catalog: ApiKeyScopeCatalog
  messages: ScopeMessages
  value: string[]
  onChange: (scopes: string[]) => void
  onShowAll: () => void
  disabled: boolean
}) {
  const t = useTranslations("oauth.consent")
  const tKeys = useTranslations("account.apiKeys")
  const asked = {
    ...catalog,
    scopes: catalog.scopes.filter(({ scope }) => requested.includes(scope))
  }
  const items = groupScopes(asked, requested).flatMap((group) => group.scopes)

  return (
    <div className="grid grid-cols-1 gap-3">
      <ScopesHeading count={value.length} help={messages.help} />
      <Checkbox.Group
        appearance="card"
        disabled={disabled}
        value={value}
        onValueChange={onChange}
      >
        <Checkbox.Legend className="sr-only">{tKeys("scopes")}</Checkbox.Legend>
        {items.map((scope) => (
          <Checkbox.Item
            key={scope.scope}
            value={scope.scope}
            label={scope.label}
            description={
              <span className="grid justify-items-start gap-1">
                {scope.description}
                {scope.high_risk && <HigherRisk />}
              </span>
            }
          />
        ))}
      </Checkbox.Group>
      {includesHighRiskScope(value, catalog.scopes) && (
        <ScopeWarning>{messages.higherRisk}</ScopeWarning>
      )}
      {value.length === 0 && (
        <ScopeWarning id={scopesHintId(SCOPES_ID)}>
          {messages.required}
        </ScopeWarning>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="-ms-2 w-fit"
        icon={ListChecksIcon}
        disabled={disabled}
        onClick={onShowAll}
      >
        {t("allScopes")}
      </Button>
    </div>
  )
}

function ConsentSkeleton() {
  const t = useTranslations("oauth.consent")
  return (
    <div role="status" aria-label={t("loading")} className="grid gap-5">
      {["w-2/5", "w-3/4", "w-full", "w-11/12", "w-3/5"].map((width) => (
        // Not Kumo's SkeletonLine: its random widths differ between the server's
        // page and the browser's.
        <div
          key={width}
          className={`h-4 rounded-full bg-kumo-fill motion-safe:animate-pulse ${width}`}
        />
      ))}
    </div>
  )
}

/** The question itself: who is asking, for what, and the two answers. */
function ConsentForm({
  request,
  catalog,
  onRetryCatalog,
  onExpired,
  onAnswered
}: {
  request: OAuthConsentRequest
  catalog: Loadable<ApiKeyScopeCatalog>
  onRetryCatalog: () => void
  onExpired: () => void
  /** The answer was accepted, and the browser is going back to the app. */
  onAnswered: () => void
}) {
  const t = useTranslations("oauth.consent")
  const locale = useLocale()
  const { client } = request

  const [scopes, setScopes] = useState(request.scopes)
  const [showAll, setShowAll] = useState(false)
  const [pending, setPending] = useState<"approve" | "deny" | null>(null)
  const [reauthOpen, setReauthOpen] = useState(false)
  const busy = pending !== null
  const messages: ScopeMessages = {
    help: t("scopesHelp", { client: client.name }),
    required: t("scopesRequired"),
    higherRisk: t("higherRiskNotice")
  }

  async function decide(approve: boolean) {
    setPending(approve ? "approve" : "deny")
    try {
      const result = await decideOAuthConsentRequest(
        request.id,
        approve ? { approve, scopes } : { approve }
      )
      const target = safeClientRedirect(result?.redirect_to)
      if (!target) throw new Error("The response had no usable redirect.")
      onAnswered()
      window.location.assign(target)
    } catch (error) {
      if (approve && isRecentAuthError(error)) {
        setReauthOpen(true)
        return
      }
      if (isSignInRequired(error)) {
        sendToLogin(locale)
        return
      }
      if (error instanceof ApiError && error.status === 404) {
        onExpired()
        return
      }
      toast.error(approve ? t("approveFailed") : t("denyFailed"), {
        description: apiErrorDetail(error)
      })
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      <div className="grid justify-items-start gap-6">
        <Connection icon={PlugsConnectedIcon} />
        <div className="grid gap-1.5">
          <h1 className="text-2xl font-semibold text-pretty">
            {t.rich("title", {
              client: client.name,
              name: (chunks) => <>{chunks}</>
            })}
          </h1>
          <p className="text-kumo-subtle text-pretty">
            {t("description", { client: client.name })}
            {client.verified && ` ${t("onlyIfStarted")}`}
          </p>
        </div>
      </div>

      {!client.verified && (
        <Banner
          variant="alert"
          icon={<ShieldWarningIcon weight="fill" />}
          title={t("unverifiedTitle")}
          description={t("unverifiedDescription")}
        />
      )}

      <dl className="divide-y divide-kumo-hairline border-y border-kumo-hairline">
        <DetailRow label={t("redirectLabel")} fit>
          {isAppScheme(client.redirect_host) ? (
            <span>
              {t.rich("redirectApp", {
                scheme: client.redirect_host,
                code: (chunks) => <code className={CODE}>{chunks}</code>
              })}
            </span>
          ) : (
            <code className={CODE}>{client.redirect_host}</code>
          )}
        </DetailRow>
        <DetailRow label={t("clientIdLabel")} fit>
          <code className={`${CODE} font-normal`}>{client.client_id}</code>
        </DetailRow>
      </dl>

      {client.loopback_only && (
        <p className="-mt-2 flex items-start gap-2 text-kumo-warning">
          <span className="flex h-lh items-center">
            <DesktopIcon aria-hidden="true" />
          </span>
          {t("loopbackWarning", { host: client.redirect_host })}
        </p>
      )}

      {request.eligible ? (
        <>
          {catalog.status === "ready" && !showAll ? (
            <RequestedScopes
              requested={request.scopes}
              catalog={catalog.data}
              messages={messages}
              value={scopes}
              onChange={setScopes}
              onShowAll={() => setShowAll(true)}
              disabled={busy}
            />
          ) : (
            <ScopePicker
              idPrefix={SCOPES_ID}
              catalog={catalog}
              onRetry={onRetryCatalog}
              value={scopes}
              onChange={setScopes}
              disabled={busy}
              messages={messages}
              defaultOpen
            />
          )}

          <p className="flex items-start gap-2 text-kumo-subtle">
            <span className="flex h-lh items-center">
              <ShieldCheckIcon aria-hidden="true" />
            </span>
            <span>
              {t("neverAllowed")} {t("revokeHint")}
            </span>
          </p>

          {/* Always in reach, however long the list of scopes is. */}
          <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-kumo-hairline bg-kumo-canvas px-4 py-4 sm:-mx-px sm:px-px">
            <Button
              variant="secondary"
              disabled={busy}
              loading={pending === "deny"}
              onClick={() => decide(false)}
            >
              {t("deny")}
            </Button>
            <Button
              variant="primary"
              disabled={busy || scopes.length === 0}
              loading={pending === "approve"}
              aria-describedby={
                scopes.length === 0 ? scopesHintId(SCOPES_ID) : undefined
              }
              onClick={() => decide(true)}
            >
              {t("approve")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Banner
            variant="error"
            icon={<WarningCircleIcon weight="fill" />}
            title={t("ineligibleTitle")}
            description={t("ineligibleDescription")}
          />
          <div className="flex justify-end">
            <Button
              variant="secondary"
              disabled={busy}
              loading={pending === "deny"}
              onClick={() => decide(false)}
            >
              {isAppScheme(client.redirect_host)
                ? t("cancelAndReturnApp", { scheme: client.redirect_host })
                : t("cancelAndReturn", { host: client.redirect_host })}
            </Button>
          </div>
        </>
      )}

      <RecentAuthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        onVerified={() => decide(true)}
        description={t("reauthDescription")}
        idPrefix="oauth-consent-reauth"
      />
    </>
  )
}

/**
 * An app asks to connect to the account, and the person answers. The steps and
 * what is sent are the older design's oauth-consent.tsx, unchanged; what
 * differs is what it renders, and that it lists the scopes the app asked for
 * before the full choice.
 */
export function ConsentView() {
  const t = useTranslations("oauth.consent")
  const locale = useLocale()
  const requestId = useSearchParams().get("request") ?? ""

  const [state, setState] = useState<ConsentState>({ status: "loading" })
  const [catalog, setCatalog] = useState<Loadable<ApiKeyScopeCatalog>>({
    status: "loading"
  })
  const [attempt, setAttempt] = useState(0)
  /** Where the browser is going once the answer is in. */
  const [returningTo, setReturningTo] = useState<string | null>(null)

  useEffect(() => {
    if (!requestId) return
    let cancelled = false

    loadConsent(requestId, locale).then((next) => {
      if (cancelled || !next) return
      if (next.status === "ready") {
        setCatalog(
          next.catalog
            ? { status: "ready", data: next.catalog }
            : { status: "error" }
        )
      }
      setState(next)
    })

    return () => {
      cancelled = true
    }
  }, [requestId, locale, attempt])

  async function retryCatalog() {
    setCatalog({ status: "loading" })
    try {
      setCatalog({ status: "ready", data: await getApiKeyScopes() })
    } catch (error) {
      if (isSignInRequired(error)) {
        sendToLogin(locale)
        return
      }
      setCatalog({ status: "error" })
    }
  }

  if (!requestId) {
    return (
      <ConnectionStatus
        icon={PlugsIcon}
        broken
        title={t("missingTitle")}
        description={t("missingDescription")}
      />
    )
  }

  if (returningTo !== null) {
    return (
      <ConnectionStatus
        icon={PlugsConnectedIcon}
        title={
          isAppScheme(returningTo)
            ? t("returningApp", { scheme: returningTo })
            : t("returningTitle", { host: returningTo })
        }
        description={t("returningDescription")}
      >
        <Loader size={20} />
      </ConnectionStatus>
    )
  }

  switch (state.status) {
    case "loading":
      return <ConsentSkeleton />
    case "expired":
      return (
        <ConnectionStatus
          icon={ClockIcon}
          broken
          title={t("expiredTitle")}
          description={t("expiredDescription")}
        />
      )
    case "failed":
      return (
        <ConnectionStatus
          icon={PlugsIcon}
          broken
          title={t("loadFailed")}
          description={t("loadFailedDescription")}
        >
          <Button
            variant="secondary"
            onClick={() => {
              setState({ status: "loading" })
              setAttempt((current) => current + 1)
            }}
          >
            {t("retry")}
          </Button>
        </ConnectionStatus>
      )
    case "ready":
      return (
        <ConsentForm
          key={state.request.id}
          request={state.request}
          catalog={catalog}
          onRetryCatalog={retryCatalog}
          onExpired={() => setState({ status: "expired" })}
          onAnswered={() => setReturningTo(state.request.client.redirect_host)}
        />
      )
  }
}
