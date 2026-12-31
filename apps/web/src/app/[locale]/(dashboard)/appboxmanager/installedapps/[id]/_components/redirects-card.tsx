"use client"

import { useCallback, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { ArrowRight, Loader2, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  domainHostBody,
  type DnsCheckResult,
  type DomainOption
} from "@/api/apps/app-store"
import { checkInstanceRedirect } from "@/api/domains/domains"
import {
  useAddInstanceRedirect,
  useDeleteInstanceDomain,
  useDomains,
  useInstanceDomains,
  useInstanceRedirects,
  type InstanceRedirect
} from "@/api/domains/hooks/use-domains"
import { BaseDomainSelector } from "@/components/dashboard/base-domain-selector"
import { DnsVerificationPanel } from "@/components/dashboard/domain/dns-verification-panel"
import { HostModeToggle } from "@/components/dashboard/domain/host-mode-toggle"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import { useAuth } from "@/providers/auth-provider"

// Kumo has a copy of these rules in
// app/(kumo)/[locale]/kumo/_components/installed/redirects.tsx: change both.

// cylo-api refuses an eleventh redirect on one app.
const MAX_REDIRECTS = 10
const DNS_LABEL_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

/* -------------------------------------------------------------------------- */
/*  Add redirect form (inside the dialog, so closing it resets the fields)     */
/* -------------------------------------------------------------------------- */

function AddRedirectForm({
  appId,
  cyloId,
  ownerId,
  onClose
}: {
  appId: number
  cyloId: number
  /** Set when an admin works on another user's app: list that user's domains. */
  ownerId?: number
  onClose: () => void
}) {
  const t = useTranslations("appboxmanager.appDetail")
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
    try {
      const created = await addMutation.mutateAsync({
        ...domainHostBody(label, { rootDomain }),
        domain_id: Number(domainId),
        redirect_to_domain_id: Number(selectedTargetId)
      })
      toast.success(t("redirectsAdded", { domain: created?.domain ?? source }))
      onClose()
    } catch (error) {
      toast.error(errorMessage(error, t("redirectsAddFailed")))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("redirectsAdd")}</DialogTitle>
        <DialogDescription>{t("redirectsAddDescription")}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <Label>{t("redirectsDomain")}</Label>
          <BaseDomainSelector
            value={domainId}
            disabled={addMutation.isPending}
            ownerId={ownerId}
            fallbackDomain={appboxDomain}
            allowedBlockedDomains={allowedBlockedDomains}
            onSelect={(id, domain) => {
              setDomainId(id)
              setBaseDomain(domain)
              setRootDomain(false)
            }}
          />
        </div>

        {baseDomain && (
          <div className="space-y-2">
            <Label htmlFor="redirect-subdomain">{t("redirectsFrom")}</Label>
            {!onAppboxDomain && (
              <HostModeToggle
                rootDomain={rootDomain}
                domain={baseDomain.domain}
                onChange={setRootDomain}
              />
            )}
            {!rootDomain && (
              <>
                <div className="flex items-center gap-0">
                  <Input
                    id="redirect-subdomain"
                    value={label}
                    onChange={(event) =>
                      setLabel(
                        event.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, "")
                          .slice(0, 63)
                      )
                    }
                    className="rounded-r-none"
                    disabled={addMutation.isPending}
                  />
                  <div className="flex h-9 min-w-0 items-center rounded-r-md border border-l-0 bg-muted px-3 text-sm text-muted-foreground">
                    <span className="truncate">.{baseDomain.domain}</span>
                  </div>
                </div>
                {label && !labelValid && (
                  <p className="text-xs text-destructive">
                    {t("customDomainsSubdomainInvalid")}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="redirect-target">{t("redirectsTo")}</Label>
          <Select
            value={selectedTargetId}
            onValueChange={setTargetId}
            disabled={addMutation.isPending}
          >
            <SelectTrigger
              id="redirect-target"
              className="[&>span]:max-w-[calc(100%-1.25rem)] [&>span]:truncate"
            >
              <SelectValue placeholder={t("redirectsTargetPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {appTargets.length > 0 && (
                <SelectGroup>
                  <SelectLabel>{t("redirectsTargetApps")}</SelectLabel>
                  {appTargets.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.domain}
                      {d.app && (
                        <span className="ml-2 text-muted-foreground">
                          {d.app}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              {domainTargets.length > 0 && (
                <SelectGroup>
                  <SelectLabel>{t("redirectsTargetDomains")}</SelectLabel>
                  {domainTargets.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.domain}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
            </SelectContent>
          </Select>
        </div>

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

      <DialogFooter>
        <Button
          variant="outline"
          onClick={onClose}
          disabled={addMutation.isPending}
        >
          {t("customDomainsCancel")}
        </Button>
        <Button onClick={() => void handleAdd()} disabled={!canAdd}>
          {addMutation.isPending && (
            <Loader2 className="mr-1.5 size-4 animate-spin" />
          )}
          {t("redirectsAdd")}
        </Button>
      </DialogFooter>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*  Card                                                                       */
/* -------------------------------------------------------------------------- */

export function RedirectsCard({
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
  const { user, isAdmin } = useAuth()
  // The source and target must be the app owner's (cylo-api checks), so an
  // admin on another user's app picks from that user's domains.
  const ownerId =
    isAdmin && appOwnerId > 0 && appOwnerId !== user.id ? appOwnerId : undefined
  const { data: redirects = [], isLoading } = useInstanceRedirects(appId)
  const deleteMutation = useDeleteInstanceDomain(appId)

  const [addOpen, setAddOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<InstanceRedirect | null>(
    null
  )

  // cylo-api only changes the domains of an enabled, running app.
  const canManage = appState === 1 && appEnabled
  const atLimit = redirects.length >= MAX_REDIRECTS

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    deleteMutation.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => setDeleteTarget(null),
        onError: (error) => {
          toast.error(errorMessage(error, t("redirectsRemoveFailed")))
        }
      }
    )
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">{t("redirectsTitle")}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("redirectsDescription")}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setAddOpen(true)}
              disabled={!canManage || atLimit}
            >
              <Plus className="mr-1.5 size-4" />
              {t("redirectsAdd")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {atLimit && (
            <p className="text-xs text-muted-foreground">
              {t("redirectsLimitReached", { max: MAX_REDIRECTS })}
            </p>
          )}
          {isLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            </div>
          ) : redirects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("redirectsEmpty")}
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {redirects.map((redirect) => (
                <li
                  key={redirect.id}
                  className="flex items-center gap-3 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-sm">
                    <span className="break-all">{redirect.domain}</span>
                    <ArrowRight
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-label={t("redirectsTo")}
                    />
                    <span className="break-all text-muted-foreground">
                      {redirect.redirect_to}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-destructive hover:text-destructive disabled:text-muted-foreground"
                    onClick={() => setDeleteTarget(redirect)}
                    disabled={!canManage}
                    title={t("redirectsRemove")}
                    aria-label={t("redirectsRemove")}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <AddRedirectForm
            appId={appId}
            cyloId={cyloId}
            ownerId={ownerId}
            onClose={() => setAddOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("redirectsRemove")}</DialogTitle>
            <DialogDescription>
              {t("redirectsRemoveDescription")}
              {deleteTarget && (
                <span className="mt-1 block font-mono text-sm text-foreground">
                  {deleteTarget.domain}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              {t("customDomainsCancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              )}
              {t("redirectsRemove")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
