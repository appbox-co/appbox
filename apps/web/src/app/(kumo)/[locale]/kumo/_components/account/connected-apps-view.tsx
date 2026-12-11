"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Badge, Banner, Button, Dialog, Empty, Table } from "@cloudflare/kumo"
import {
  PlugsConnectedIcon,
  TrashIcon,
  WarningCircleIcon
} from "@phosphor-icons/react"
import { toast } from "sonner"
import type { ApiKeyScopeCatalog } from "@/api/account/account"
import type { OAuthGrant } from "@/api/oauth/oauth"
import { EMPTY_IN_CARD, type Loadable } from "../shared"
import { ListSkeleton } from "../ui/skeletons"
import { ScopeSummary } from "./scope-picker"
import { When } from "./when"

/** Prototype-only copy, in English, until the direction is agreed. */
const COPY = {
  revokeApp: (name: string) => `Revoke ${name}`
}

export interface ConnectedAppsViewProps {
  /** The apps the account has connected (its OAuth grants). */
  grants: Loadable<OAuthGrant[]>
  /** Names and presets for the scopes; the list works without them. */
  scopeCatalog: ApiKeyScopeCatalog | undefined
  onRevoke: (id: number) => Promise<unknown>
}

/** The client's id: its metadata URL, or the id it registered with. */
function ClientId({ grant }: { grant: OAuthGrant }) {
  return (
    <span
      className="truncate font-mono text-[0.9em] text-kumo-subtle"
      title={grant.client_id}
    >
      {grant.client_id}
    </span>
  )
}

/** Every app but Appbox's own names itself, so its name is not checked. */
function Unverified({ grant }: { grant: OAuthGrant }) {
  const t = useTranslations("account.connectedApps")
  if (grant.client_kind === "first_party") return null
  return (
    <Badge variant="neutral" className="shrink-0">
      {t("unverified")}
    </Badge>
  )
}

interface GrantProps {
  grant: OAuthGrant
  catalog: ApiKeyScopeCatalog | undefined
  onRevoke: (grant: OAuthGrant) => void
}

function RevokeButton({ grant, onRevoke }: GrantProps) {
  const t = useTranslations("account.connectedApps")
  return (
    <Button
      size="sm"
      variant="secondary-destructive"
      icon={TrashIcon}
      className="whitespace-nowrap"
      aria-label={COPY.revokeApp(grant.client_name)}
      onClick={() => onRevoke(grant)}
    >
      {t("revoke")}
    </Button>
  )
}

/** One app as a table row. Columns appear as the table gets room for them. */
function GrantRow(props: GrantProps) {
  const t = useTranslations("account.connectedApps")
  const { grant, catalog } = props

  return (
    <Table.Row>
      {/* Takes the slack and truncates. */}
      <Table.Cell className="w-full max-w-0 overflow-hidden">
        <span className="grid min-w-0 gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium" title={grant.client_name}>
              {grant.client_name}
            </span>
            <Unverified grant={grant} />
          </span>
          <ClientId grant={grant} />
        </span>
      </Table.Cell>
      <Table.Cell>
        <ScopeSummary
          name={grant.client_name}
          scopes={grant.scopes}
          catalog={catalog}
        />
      </Table.Cell>
      <Table.Cell className="hidden @min-[60rem]:table-cell">
        <When value={grant.created_at} never={t("never")} />
      </Table.Cell>
      <Table.Cell className="hidden @min-[50rem]:table-cell">
        <When value={grant.last_used_at} never={t("never")} />
      </Table.Cell>
      <Table.Cell>
        <span className="flex justify-end">
          <RevokeButton {...props} />
        </span>
      </Table.Cell>
    </Table.Row>
  )
}

/** One app as a card, where there is no room for a table. */
function GrantCard(props: GrantProps) {
  const t = useTranslations("account.connectedApps")
  const { grant, catalog } = props
  const facts = [
    {
      label: t("scopes"),
      value: (
        <ScopeSummary
          name={grant.client_name}
          scopes={grant.scopes}
          catalog={catalog}
        />
      )
    },
    {
      label: t("created"),
      value: <When value={grant.created_at} never={t("never")} />
    },
    {
      label: t("lastUsed"),
      value: <When value={grant.last_used_at} never={t("never")} />
    }
  ]

  return (
    <article className="grid grid-cols-1 gap-3 rounded-lg bg-kumo-base px-4 py-3.5 shadow-xs ring ring-kumo-line">
      <header className="grid min-w-0 gap-1">
        <span className="flex min-w-0 items-start justify-between gap-3">
          <h2 className="min-w-0 font-medium wrap-break-word">
            {grant.client_name}
          </h2>
          <Unverified grant={grant} />
        </span>
        <ClientId grant={grant} />
      </header>
      <dl className="grid grid-cols-1 gap-1.5">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex min-w-0 items-center justify-between gap-4"
          >
            <dt className="shrink-0 text-kumo-subtle">{fact.label}</dt>
            <dd className="flex min-w-0 justify-end">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end border-t border-kumo-hairline pt-3">
        <RevokeButton {...props} />
      </div>
    </article>
  )
}

/**
 * The apps the account has connected, such as AI assistants signed in
 * through OAuth, as a table: what each may do, when it was connected and last
 * used, and revoking its access.
 */
export function ConnectedAppsView({
  grants,
  scopeCatalog,
  onRevoke
}: ConnectedAppsViewProps) {
  const t = useTranslations("account.connectedApps")

  // The target outlives its dialog being open, so that the dialog still
  // shows it while it animates out.
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<OAuthGrant | null>(null)
  const [revoking, setRevoking] = useState(false)

  const list = grants.status === "ready" ? grants.data : []

  function startRevoke(grant: OAuthGrant) {
    setRevokeTarget(grant)
    setRevokeOpen(true)
  }

  async function confirmRevoke() {
    if (!revokeTarget) return
    setRevoking(true)
    try {
      await onRevoke(revokeTarget.id)
      setRevokeOpen(false)
      toast.success(t("revokeSuccess", { client: revokeTarget.client_name }))
    } catch {
      toast.error(t("revokeFailed"))
    } finally {
      setRevoking(false)
    }
  }

  const grantProps = (grant: OAuthGrant): GrantProps => ({
    grant,
    catalog: scopeCatalog,
    onRevoke: startRevoke
  })

  return (
    <div className="flex flex-col gap-6">
      <header className="grid max-w-prose gap-1.5">
        <h1 className="flex items-center gap-2.5 text-2xl font-semibold">
          <PlugsConnectedIcon aria-hidden="true" size={24} />
          {t("title")}
        </h1>
        <p className="text-kumo-subtle">{t("description")}</p>
        <p className="text-kumo-subtle">{t("explainer")}</p>
      </header>

      {/* The container the table's columns and the card fallback respond to. */}
      <div className="@container grid min-w-0 grid-cols-1 gap-3">
        {grants.status === "loading" && <ListSkeleton rows={3} />}

        {grants.status === "error" && (
          <Banner
            variant="error"
            icon={<WarningCircleIcon weight="fill" />}
            title={t("loadFailed")}
          />
        )}

        {grants.status === "ready" && list.length === 0 && (
          <div className="rounded-lg bg-kumo-base ring ring-kumo-hairline">
            <Empty
              className={EMPTY_IN_CARD}
              icon={<PlugsConnectedIcon size={40} />}
              title={t("empty")}
              description={t("emptyDescription")}
            />
          </div>
        )}

        {list.length > 0 && (
          <>
            <div className="hidden overflow-x-auto rounded-lg bg-kumo-base shadow-xs ring ring-kumo-line @xl:block">
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.Head>{t("client")}</Table.Head>
                    <Table.Head>{t("scopes")}</Table.Head>
                    <Table.Head className="hidden @min-[60rem]:table-cell">
                      {t("created")}
                    </Table.Head>
                    <Table.Head className="hidden @min-[50rem]:table-cell">
                      {t("lastUsed")}
                    </Table.Head>
                    <Table.Head>
                      <span className="sr-only">{t("actions")}</span>
                    </Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {list.map((grant) => (
                    <GrantRow key={grant.id} {...grantProps(grant)} />
                  ))}
                </Table.Body>
              </Table>
            </div>

            <ul className="grid list-none grid-cols-1 gap-3 @xl:hidden">
              {list.map((grant) => (
                <li key={grant.id} className="min-w-0">
                  <GrantCard {...grantProps(grant)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Dialog.Root
        role="alertdialog"
        open={revokeOpen}
        onOpenChange={(open) => {
          if (!open && !revoking) setRevokeOpen(false)
        }}
      >
        <Dialog className="grid grid-cols-1 gap-5 px-6 py-5">
          <div className="grid gap-1.5">
            <Dialog.Title className="text-lg font-semibold">
              {t("revokeTitle")}
            </Dialog.Title>
            <Dialog.Description className="text-kumo-subtle">
              {t("revokeDescription", {
                client: revokeTarget?.client_name ?? ""
              })}
            </Dialog.Description>
          </div>

          {revokeTarget && (
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg bg-kumo-elevated px-3 py-2.5 ring ring-kumo-hairline">
              <span className="min-w-0 font-medium wrap-break-word">
                {revokeTarget.client_name}
              </span>
              <ClientId grant={revokeTarget} />
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setRevokeOpen(false)}
              disabled={revoking}
            >
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmRevoke()}
              disabled={revoking}
              loading={revoking}
            >
              {t("confirmRevoke")}
            </Button>
          </div>
        </Dialog>
      </Dialog.Root>
    </div>
  )
}
