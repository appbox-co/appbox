"use client"

import { useCallback, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Empty, InputGroup, Select, Tooltip } from "@cloudflare/kumo"
import {
  ArrowBendUpRightIcon,
  ArrowRightIcon,
  PlusIcon,
  TrashIcon
} from "@phosphor-icons/react"
import { toast } from "sonner"
import {
  domainHostBody,
  supportsRedirects,
  type DnsCheckResult,
  type DomainOption
} from "@/api/apps/app-store"
import { useAppDetail } from "@/api/apps/hooks/use-app-store"
import { checkInstanceRedirect } from "@/api/domains/domains"
import {
  useAddInstanceRedirect,
  useDeleteInstanceDomain,
  useDomains,
  useInstanceDomains,
  useInstanceRedirects,
  type InstanceRedirect
} from "@/api/domains/hooks/use-domains"
import { useAuth } from "@/providers/auth-provider"
import { BaseDomainSelector } from "../install/base-domain-selector"
import { DnsVerificationPanel } from "../install/dns-verification-panel"
import { HostModeToggle } from "../install/host-mode-toggle"
import { EMPTY_IN_CARD } from "../shared"
import { ActionDialog } from "../ui/actions-dialog"
import { FieldBlock, FieldError } from "../ui/field-parts"
import { Panel } from "../ui/panel"
import { LinesSkeleton } from "../ui/skeletons"

/*
 * The rules here (the limit, the source name, which targets are offered, the
 * default target and the source check) are taken from the older design's
 * app/[locale]/(dashboard)/appboxmanager/installedapps/[id]/_components/
 * redirects-card.tsx. Until the older design is removed, change that file
 * and this one together.
 */

// cylo-api refuses an eleventh redirect on one app.
const MAX_REDIRECTS = 10
const DNS_LABEL_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

/* -------------------------------------------------------------------------- */
/*  Add a redirect                                                             */
/* -------------------------------------------------------------------------- */

function AddRedirectDialog({
  appId,
  cyloId,
  ownerId,
  open,
  onOpenChange
}: {
  appId: number
  cyloId: number
  /** Set when an admin works on another user's app: list that user's domains. */
  ownerId?: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations("appboxmanager.appDetail")
  const tCommon = useTranslations("kumo.common")
  const { cylos } = useAuth()
  const { data: domains = [] } = useDomains(ownerId)
  const { data: appDomains = [] } = useInstanceDomains(appId)
  const addMutation = useAddInstanceRedirect(appId)

  const [domainId, setDomainId] = useState("")
  const [baseDomain, setBaseDomain] = useState<DomainOption | null>(null)
  const [rootDomain, setRootDomain] = useState(false)
  const [label, setLabel] = useState("www")
  const [targetId, setTargetId] = useState<string | null>(null)
  const [dnsVerified, setDnsVerified] = useState(false)
  const [error, setError] = useState<string>()

  const cylo = cylos.find((c) => c.id === cyloId)
  const serverIp = cylo?.server_ip ?? ""

  // The Appbox's own address is offered beside the customer's domains. Only
  // names under it can redirect, and cylo-api sets their DNS.
  const cyloDomain = cylo?.domain
  const cyloDomainId = cylo?.domain_id
  const appboxDomain = useMemo<DomainOption | null>(
    () =>
      cyloDomainId && cyloDomain
        ? { id: cyloDomainId, domain: cyloDomain, type: "subdomain" }
        : null,
    [cyloDomainId, cyloDomain]
  )
  const allowedBlockedDomains = useMemo(
    () => (cyloDomain ? [cyloDomain] : []),
    [cyloDomain]
  )
  const onAppboxDomain =
    baseDomain !== null && baseDomain.domain === cyloDomain
  const labelValid = DNS_LABEL_REGEX.test(label)
  const source = !baseDomain
    ? ""
    : rootDomain
      ? baseDomain.domain
      : labelValid
        ? `${label}.${baseDomain.domain}`
        : ""

  // A redirect can point at a base domain or an app's hostname, but not at
  // another redirect or at itself. A root redirect shares its name with the
  // base domain row, so names are compared, not rows.
  const targets = useMemo(() => {
    const redirectNames = new Set(
      domains.filter((d) => d.redirect_to).map((d) => d.domain)
    )
    return domains.filter(
      (d) =>
        !redirectNames.has(d.domain) &&
        (d.type === "domain" || Boolean(d.instance_id)) &&
        d.domain !== source
    )
  }, [domains, source])
  const appTargets = targets.filter((d) => d.instance_id)
  const domainTargets = targets.filter((d) => !d.instance_id)

  // Until the customer picks one, the target is this app's primary hostname.
  const primaryId = appDomains.find(
    (d) => d.is_initial === 1 || d.is_initial === true
  )?.id
  const defaultTargetId =
    primaryId !== undefined && targets.some((d) => d.id === primaryId)
      ? String(primaryId)
      : ""
  const selectedTargetId = targetId ?? defaultTargetId

  const handleSelectDomain = useCallback(
    (id: string, domain: DomainOption | null) => {
      setDomainId(id)
      setBaseDomain(domain)
      setRootDomain(false)
    },
    []
  )

  // Checks the source only; the target is checked when the redirect is added.
  const check = useCallback(async (): Promise<DnsCheckResult> => {
    try {
      const result = await checkInstanceRedirect(appId, {
        ...domainHostBody(label, { rootDomain }),
        domain_id: Number(domainId)
      })
      if (result.available) return result
      return {
        ...result,
        verified: false,
        problem: t("redirectsSourceInUse", { domain: result.domain })
      }
    } catch (error) {
      return {
        verified: false,
        problem: errorMessage(error, t("redirectsCheckFailed"))
      }
    }
  }, [appId, label, rootDomain, domainId, t])

  const canAdd =
    Boolean(source) &&
    Boolean(selectedTargetId) &&
    (dnsVerified || onAppboxDomain) &&
    !addMutation.isPending

  const handleAdd = async () => {
    if (!canAdd) return
    setError(undefined)
    try {
      const created = await addMutation.mutateAsync({
        ...domainHostBody(label, { rootDomain }),
        domain_id: Number(domainId),
        redirect_to_domain_id: Number(selectedTargetId)
      })
      toast.success(t("redirectsAdded", { domain: created?.domain ?? source }))
      onOpenChange(false)
    } catch (error) {
      setError(errorMessage(error, t("redirectsAddFailed")))
    }
  }

  const fromLabel = t("redirectsFrom")

  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      wide
      title={t("redirectsAdd")}
      description={t("redirectsAddDescription")}
      error={error}
      cancelLabel={tCommon("cancel")}
      cancelDisabled={addMutation.isPending}
      onCancel={() => onOpenChange(false)}
      confirmLabel={t("redirectsAdd")}
      confirmDisabled={!canAdd}
      confirmLoading={addMutation.isPending}
      onConfirm={() => void handleAdd()}
    >
      <div className="grid grid-cols-1 gap-5">
        <FieldBlock label={t("redirectsDomain")}>
          {/* Enter inside the picker chooses or adds a base domain; it must
              not also press the dialog's Add button. */}
          <div
            onKeyDown={(event) => {
              if (event.key === "Enter") event.stopPropagation()
            }}
          >
            <BaseDomainSelector
              value={domainId}
              enabled={open}
              disabled={addMutation.isPending}
              fallbackDomain={appboxDomain}
              allowedBlockedDomains={allowedBlockedDomains}
              ownerId={ownerId}
              onSelect={handleSelectDomain}
            />
          </div>
        </FieldBlock>

        {baseDomain && (
          <FieldBlock label={fromLabel}>
            {!onAppboxDomain && (
              <HostModeToggle
                rootDomain={rootDomain}
                domain={baseDomain.domain}
                disabled={addMutation.isPending}
                onChange={setRootDomain}
              />
            )}
            {!rootDomain && (
              <>
                <InputGroup disabled={addMutation.isPending}>
                  <InputGroup.Input
                    aria-label={fromLabel}
                    aria-invalid={(label && !labelValid) || undefined}
                    value={label}
                    onChange={(event) =>
                      setLabel(
                        event.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                          .slice(0, 63)
                      )
                    }
                  />
                  <InputGroup.Suffix>.{baseDomain.domain}</InputGroup.Suffix>
                </InputGroup>
                {label && !labelValid && (
                  <FieldError>{t("customDomainsSubdomainInvalid")}</FieldError>
                )}
              </>
            )}
          </FieldBlock>
        )}

        <Select
          label={t("redirectsTo")}
          className="w-full"
          placeholder={t("redirectsTargetPlaceholder")}
          // Kumo shows the placeholder for null; "" would count as a value.
          value={selectedTargetId || null}
          onValueChange={(value) => {
            if (value !== null) setTargetId(value)
          }}
          renderValue={(value) =>
            targets.find((d) => String(d.id) === value)?.domain
          }
          disabled={addMutation.isPending}
        >
          {appTargets.length > 0 && (
            <Select.Group>
              <Select.GroupLabel>{t("redirectsTargetApps")}</Select.GroupLabel>
              {appTargets.map((d) => (
                <Select.Option key={d.id} value={String(d.id)}>
                  {d.domain}
                  {d.app && (
                    <span className="ms-2 text-kumo-subtle">{d.app}</span>
                  )}
                </Select.Option>
              ))}
            </Select.Group>
          )}
          {domainTargets.length > 0 && (
            <Select.Group>
              <Select.GroupLabel>
                {t("redirectsTargetDomains")}
              </Select.GroupLabel>
              {domainTargets.map((d) => (
                <Select.Option key={d.id} value={String(d.id)}>
                  {d.domain}
                </Select.Option>
              ))}
            </Select.Group>
          )}
        </Select>

        {source && !onAppboxDomain && (
          <DnsVerificationPanel
            subdomain={rootDomain ? "" : label}
            rootDomain={rootDomain}
            host={rootDomain ? "@" : label}
            domainId={Number(domainId)}
            cyloId={cyloId}
            fullDomain={source}
            serverIp={serverIp}
            dnsVerified={dnsVerified}
            onVerified={setDnsVerified}
            check={check}
          />
        )}
      </div>
    </ActionDialog>
  )
}

/* -------------------------------------------------------------------------- */
/*  Panel                                                                      */
/* -------------------------------------------------------------------------- */

function RedirectsPanel({
  appId,
  appOwnerId,
  cyloId,
  appState,
  appEnabled
}: {
  appId: number
  appOwnerId: number
  cyloId: number
  appState: number
  appEnabled: boolean
}) {
  const t = useTranslations("appboxmanager.appDetail")
  const tCommon = useTranslations("kumo.common")
  const { user, isAdmin } = useAuth()
  // The source and target must be the app owner's (cylo-api checks), so an
  // admin on another user's app picks from that user's domains.
  const ownerId =
    isAdmin && appOwnerId > 0 && appOwnerId !== user.id ? appOwnerId : undefined
  const { data: redirects = [], isLoading } = useInstanceRedirects(appId)
  const deleteMutation = useDeleteInstanceDomain(appId)

  const [addOpen, setAddOpen] = useState(false)
  // A new key on each open starts the form empty. The dialog is first
  // mounted on first open, so its lists load only when they are needed.
  const [addKey, setAddKey] = useState(0)
  // The target outlives the dialog being open, so that the dialog still shows
  // it while it animates out.
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<InstanceRedirect | null>(
    null
  )
  const [deleteError, setDeleteError] = useState<string>()

  // cylo-api only changes the domains of an enabled, running app.
  const canManage = appState === 1 && appEnabled
  const atLimit = redirects.length >= MAX_REDIRECTS

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    setDeleteError(undefined)
    deleteMutation.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => setDeleteOpen(false),
        onError: (error) => {
          setDeleteError(errorMessage(error, t("redirectsRemoveFailed")))
        }
      }
    )
  }

  return (
    <>
      <Panel
        title={t("redirectsTitle")}
        count={isLoading ? undefined : redirects.length}
        action={
          <Button
            size="sm"
            variant="primary"
            icon={PlusIcon}
            disabled={!canManage || atLimit}
            onClick={() => {
              setAddKey((key) => key + 1)
              setAddOpen(true)
            }}
          >
            {t("redirectsAdd")}
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-3">
          <p className="text-kumo-subtle">{t("redirectsDescription")}</p>
          {atLimit && (
            <p className="text-sm text-kumo-subtle">
              {t("redirectsLimitReached", { max: MAX_REDIRECTS })}
            </p>
          )}
          {isLoading ? (
            <LinesSkeleton />
          ) : redirects.length === 0 ? (
            <Empty
              className={EMPTY_IN_CARD}
              size="sm"
              icon={<ArrowBendUpRightIcon size={32} />}
              title={t("redirectsEmpty")}
            />
          ) : (
            <ul className="divide-y divide-kumo-hairline rounded-lg ring ring-kumo-hairline">
              {redirects.map((redirect) => (
                <li
                  key={redirect.id}
                  className="flex items-center gap-3 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[0.9em]">
                    <span className="break-all">{redirect.domain}</span>
                    <ArrowRightIcon
                      role="img"
                      aria-label={t("redirectsTo")}
                      className="shrink-0 text-kumo-subtle"
                    />
                    <span className="break-all text-kumo-subtle">
                      {redirect.redirect_to}
                    </span>
                  </div>
                  <Tooltip
                    content={t("redirectsRemove")}
                    render={
                      <Button
                        size="sm"
                        shape="square"
                        variant="secondary-destructive"
                        icon={TrashIcon}
                        aria-label={`${t("redirectsRemove")}: ${redirect.domain}`}
                        disabled={!canManage}
                        onClick={() => {
                          setDeleteError(undefined)
                          setDeleteTarget(redirect)
                          setDeleteOpen(true)
                        }}
                      />
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      {addKey > 0 && (
        <AddRedirectDialog
          key={addKey}
          appId={appId}
          cyloId={cyloId}
          ownerId={ownerId}
          open={addOpen}
          onOpenChange={setAddOpen}
        />
      )}

      <ActionDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        alert
        destructive
        title={t("redirectsRemove")}
        description={
          <>
            <span>{t("redirectsRemoveDescription")}</span>
            {deleteTarget && (
              <span className="font-mono text-[0.9em] break-all text-kumo-default">
                {deleteTarget.domain}
              </span>
            )}
          </>
        }
        error={deleteError}
        cancelLabel={tCommon("cancel")}
        cancelDisabled={deleteMutation.isPending}
        cancelAutoFocus
        onCancel={() => setDeleteOpen(false)}
        confirmLabel={t("redirectsRemove")}
        confirmLoading={deleteMutation.isPending}
        confirmDisabled={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  )
}

/** Redirects are offered on web apps, a VPS included. */
export function Redirects({
  appId,
  appOwnerId,
  catalogueAppId,
  cyloId,
  appState,
  appEnabled
}: {
  appId: number
  /** The account that owns the app. */
  appOwnerId: number
  /** The app's id in the catalogue, which says whether it is a web app. */
  catalogueAppId: number
  cyloId: number
  appState: number
  appEnabled: boolean
}) {
  const { data: catalogueApp } = useAppDetail(catalogueAppId)
  if (!catalogueApp || !supportsRedirects(catalogueApp)) return null
  return (
    <RedirectsPanel
      appId={appId}
      appOwnerId={appOwnerId}
      cyloId={cyloId}
      appState={appState}
      appEnabled={appEnabled}
    />
  )
}
