"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import {
  Badge,
  Button,
  Collapsible,
  Link as KumoLink,
  Select
} from "@cloudflare/kumo"
import {
  CheckIcon,
  CopyIcon,
  ShieldCheckIcon,
  XCircleIcon
} from "@phosphor-icons/react"
import { checkSubdomainDns, type DnsCheckResult } from "@/api/apps/app-store"
import { DNS_PROVIDERS } from "./logic"

/* -------------------------------------------------------------------------- */
/*  Provider guide                                                             */
/* -------------------------------------------------------------------------- */

function DnsProviderGuide({
  fullDomain,
  ip,
  rootDomain = false,
  host: explicitHost,
  verifyLabel
}: {
  fullDomain: string
  ip: string
  /** What the button under the guide says. */
  verifyLabel: string
  rootDomain?: boolean
  host?: string
}) {
  const t = useTranslations("kumo.install.dns")
  const [open, setOpen] = useState(false)
  const [providerId, setProviderId] = useState<string | null>(null)
  const provider = DNS_PROVIDERS.find(({ id }) => id === providerId)
  const nameOf = (id: string) =>
    DNS_PROVIDERS.find((entry) => entry.id === id)?.name ?? t("otherProvider")

  const host =
    explicitHost ??
    (rootDomain
      ? "@"
      : fullDomain.split(".").length > 2
        ? fullDomain.split(".").slice(0, -2).join(".")
        : "@")

  const steps = provider
    ? t(`steps.${provider.id}`, {
        host,
        ip,
        button: verifyLabel
      }).split("\n")
    : []

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen}>
      <Collapsible.DefaultTrigger>{t("help")}</Collapsible.DefaultTrigger>
      <Collapsible.DefaultPanel>
        <Select
          aria-label={t("provider")}
          className="w-full"
          placeholder={t("provider")}
          value={providerId}
          onValueChange={setProviderId}
          renderValue={nameOf}
        >
          {DNS_PROVIDERS.map(({ id }) => (
            <Select.Option key={id} value={id}>
              {nameOf(id)}
            </Select.Option>
          ))}
        </Select>

        {provider && (
          <div className="grid gap-2">
            <ol className="grid list-none gap-1.5">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-2 text-sm text-kumo-subtle">
                  <span className="w-5 shrink-0 font-medium text-kumo-default tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            {provider.url && (
              <div className="text-sm">
                <KumoLink
                  href={provider.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("open", { name: provider.name })}
                  <KumoLink.ExternalIcon />
                </KumoLink>
              </div>
            )}
          </div>
        )}
      </Collapsible.DefaultPanel>
    </Collapsible.Root>
  )
}

/* -------------------------------------------------------------------------- */
/*  Verification panel                                                         */
/* -------------------------------------------------------------------------- */

function CopyButton({
  label,
  copied,
  onClick
}: {
  label: string
  copied: boolean
  onClick: () => void
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      shape="square"
      className="shrink-0"
      aria-label={label}
      // Kumo shows a button's title as its tooltip.
      title={label}
      icon={copied ? <CheckIcon className="text-kumo-success" /> : CopyIcon}
      onClick={onClick}
    />
  )
}

interface DnsVerificationPanelProps {
  subdomain: string
  /** Check the base domain itself (fullDomain) rather than a subdomain. */
  rootDomain?: boolean
  /**
   * The record's host label, such as "www". Pass it for a hostname that must
   * have one A record and no other records, like a redirect source: the
   * instructions then say so, as they do for a root domain.
   */
  host?: string
  domainId: number
  cyloId: number
  fullDomain: string
  serverIp: string
  dnsVerified: boolean
  onVerified: (verified: boolean) => void
  /**
   * Replaces the default check (POST domains/checkdns/v2). Keep it stable
   * with useCallback: a new function starts a new check.
   */
  check?: () => Promise<DnsCheckResult>
}

export function DnsVerificationPanel({
  subdomain,
  rootDomain = false,
  host,
  domainId,
  cyloId,
  fullDomain,
  serverIp,
  dnsVerified,
  onVerified,
  check
}: DnsVerificationPanelProps) {
  const t = useTranslations("appstore")
  const tKumo = useTranslations("kumo.install.dns")
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<DnsCheckResult | null>(
    serverIp ? { verified: false, expected_ip: serverIp } : null
  )
  const [copied, setCopied] = useState<"domain" | "ip" | null>(null)
  const hostReady = rootDomain || Boolean(subdomain.trim())

  const runVerification = useCallback(
    async (resetResult = false) => {
      if (!hostReady || !domainId || !cyloId) return
      setChecking(true)
      if (resetResult) setResult(null)
      try {
        const res = check
          ? await check()
          : await checkSubdomainDns(subdomain, domainId, cyloId, {
              rootDomain
            })
        setResult(res)
        onVerified(res.verified)
      } catch {
        setResult({ verified: false })
        onVerified(false)
      } finally {
        setChecking(false)
      }
    },
    [hostReady, subdomain, rootDomain, domainId, cyloId, onVerified, check]
  )

  useEffect(() => {
    setResult(serverIp ? { verified: false, expected_ip: serverIp } : null)
    onVerified(false)
    if (!hostReady || !domainId || !cyloId) return

    const timer = setTimeout(() => {
      void runVerification()
    }, 600)

    return () => clearTimeout(timer)
  }, [hostReady, domainId, cyloId, serverIp, onVerified, runVerification])

  const handleVerify = async () => {
    await runVerification(true)
  }

  const handleCopy = (text: string, which: "domain" | "ip" = "domain") => {
    navigator.clipboard.writeText(text)
    setCopied(which)
    setTimeout(() => setCopied(null), 2000)
  }

  const verifyLabel =
    result && !result.verified
      ? t("install.domain.retryVerify")
      : t("install.domain.verifyDns")

  if (dnsVerified) {
    // Kumo's Banner has no success variant, so this borrows its layout.
    return (
      <div className="flex items-start gap-3 rounded-lg bg-kumo-success-tint px-4 py-3 text-kumo-success">
        <span className="flex h-lh shrink-0 items-center">
          <ShieldCheckIcon aria-hidden="true" size={16} weight="fill" />
        </span>
        <span>{t("install.domain.dnsVerified", { domain: fullDomain })}</span>
      </div>
    )
  }

  return (
    <div className="grid gap-3 rounded-lg bg-kumo-tint px-4 py-3">
      <div className="grid gap-1">
        <p className="font-medium">{t("install.domain.dnsSetupTitle")}</p>
        <p className="text-sm leading-snug text-kumo-subtle">
          {rootDomain
            ? t("install.domain.dnsInstructionRoot", { domain: fullDomain })
            : host
              ? t("install.domain.dnsInstructionHost", {
                  domain: fullDomain,
                  host
                })
              : t("install.domain.dnsInstruction")}
        </p>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg bg-kumo-base px-3 py-2.5 ring ring-kumo-hairline">
        <span className="text-sm text-kumo-subtle">{tKumo("type")}</span>
        <span className="text-sm text-kumo-subtle">{tKumo("host")}</span>
        <span className="text-sm text-kumo-subtle">{tKumo("value")}</span>

        <span>
          <Badge variant="neutral">A</Badge>
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate font-mono text-[0.9em]">{fullDomain}</span>
          <CopyButton
            label={tKumo("copyHost")}
            copied={copied === "domain"}
            onClick={() => handleCopy(fullDomain)}
          />
        </span>
        <span className="flex items-center gap-1">
          {result?.expected_ip ? (
            <>
              <span className="font-mono text-[0.9em]">
                {result.expected_ip}
              </span>
              <CopyButton
                label={t("install.domain.copyIp")}
                copied={copied === "ip"}
                onClick={() => handleCopy(result.expected_ip ?? "", "ip")}
              />
            </>
          ) : (
            <span className="text-sm text-kumo-subtle">
              {tKumo("loadIp", { button: verifyLabel })}
            </span>
          )}
        </span>
      </div>

      {result?.expected_ip && (
        <DnsProviderGuide
          fullDomain={fullDomain}
          ip={result.expected_ip}
          rootDomain={rootDomain}
          host={host}
          verifyLabel={verifyLabel}
        />
      )}

      {result && !result.verified && (
        <div className="flex items-start gap-2 text-kumo-danger">
          <span className="flex h-lh shrink-0 items-center">
            <XCircleIcon aria-hidden="true" size={16} weight="fill" />
          </span>
          <div className="grid gap-0.5">
            <p>{result.problem || t("install.domain.dnsNotPointing")}</p>
            {result.resolved_ip && !result.problem && (
              <p className="text-sm text-kumo-subtle">
                {t("install.domain.dnsResolvedTo", { ip: result.resolved_ip })}
              </p>
            )}
          </div>
        </div>
      )}

      <Button
        variant="secondary"
        onClick={handleVerify}
        disabled={checking || !hostReady}
        loading={checking}
      >
        {checking ? t("install.domain.verifying") : verifyLabel}
      </Button>
    </div>
  )
}
