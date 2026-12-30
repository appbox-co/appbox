"use client"

import { useTranslations } from "next-intl"
import { LinkButton } from "@cloudflare/kumo"
import { ClockIcon, PlugsIcon } from "@phosphor-icons/react"
import { kumoRoutes } from "../kumo-routes"
import { NO_PREFETCH } from "../page-link"
import { ConnectionStatus } from "./status"

/**
 * The errors with a hint of their own. invalid_client has none: it covers
 * unknown apps, apps Appbox doesn't support yet and details it couldn't fetch,
 * and the server's own text says which.
 */
const KNOWN_ERRORS = [
  "invalid_request",
  "invalid_client_metadata",
  "unsupported_response_type",
  "invalid_target",
  "invalid_scope",
  "temporarily_unavailable"
] as const

type KnownError = (typeof KNOWN_ERRORS)[number]

const isKnown = (error: string): error is KnownError =>
  (KNOWN_ERRORS as readonly string[]).includes(error)

/** Why an app couldn't connect to Appbox, from the address it was sent to. */
export function OAuthErrorView({
  error,
  description
}: {
  error: string
  description: string
}) {
  const t = useTranslations("oauth.error")
  const rateLimited = error === "temporarily_unavailable"

  return (
    <ConnectionStatus
      icon={rateLimited ? ClockIcon : PlugsIcon}
      broken
      title={rateLimited ? t("rateLimitedTitle") : t("title")}
      description={isKnown(error) ? t(`hints.${error}`) : t("description")}
    >
      {/* The server's own description, shown as given (it is English). */}
      {(description || error) && (
        <div className="grid w-full gap-1 rounded-lg bg-kumo-tint px-4 py-3">
          {description && <p>{description}</p>}
          {error && (
            <p className="text-kumo-subtle">
              {t("codeLabel")}{" "}
              <code className="font-mono text-[0.9em] break-all">{error}</code>
            </p>
          )}
        </div>
      )}
      <p className="text-pretty">
        {rateLimited ? t("rateLimitedTryAgain") : t("tryAgain")}
      </p>
      <LinkButton href={kumoRoutes.home} variant="secondary" {...NO_PREFETCH}>
        {t("dashboard")}
      </LinkButton>
    </ConnectionStatus>
  )
}
