"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Button, Input, Select, Table } from "@cloudflare/kumo"
import { InfoIcon, TrashIcon } from "@phosphor-icons/react"
import type {
  DedicatedIpv4Address,
  DedicatedIpv4Forward,
  DedicatedIpv4ForwardRequest
} from "@/api/dedicated-ipv4/dedicated-ipv4"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { ActionDialog } from "../ui/actions-dialog"
import { AppIcon } from "../ui/app-icon"
import { AppOption } from "./assign-dialog"
import {
  canHoldAddress,
  forwardPorts,
  forwardRequest,
  isRange,
  MAX_FORWARDS,
  type ForwardForm
} from "./logic"

const EMPTY_FORM: Omit<ForwardForm, "protocol"> = {
  portFrom: "",
  portTo: "",
  appId: null,
  targetPort: ""
}

interface CustomPortsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** An address shared by an Appbox. */
  address?: DedicatedIpv4Address
  appboxName: string
  /** Every app the customer has installed. */
  apps: readonly InstalledApp[]
  adding: boolean
  removing: boolean
  /** Why the last add or remove failed. */
  error?: string
  /** `reset` empties the form once the port is added. */
  onAdd: (request: DedicatedIpv4ForwardRequest, reset: () => void) => void
  onRemove: (forward: DedicatedIpv4Forward) => void
}

/**
 * The custom ports of an address shared by an Appbox: each one sends a port
 * or range on the address to one app. Mount it again (a new `key`) each time
 * it opens, so the form starts empty.
 */
export function CustomPortsDialog({
  open,
  onOpenChange,
  address,
  appboxName,
  apps,
  adding,
  removing,
  error,
  onAdd,
  onRemove
}: CustomPortsDialogProps) {
  const t = useTranslations("kumo.ipv4")
  const tCommon = useTranslations("kumo.common")
  const [protocol, setProtocol] = useState<"tcp" | "udp">("tcp")
  const [form, setForm] = useState(EMPTY_FORM)
  const set = (change: Partial<typeof EMPTY_FORM>) =>
    setForm((current) => ({ ...current, ...change }))

  const forwards = address?.forwards ?? []
  const full = forwards.length >= MAX_FORWARDS
  const appsHere = apps.filter(
    (app) => app.cylo_id === address?.cylo_id && canHoldAddress(app)
  )
  const range = isRange(form)
  const request = forwardRequest({ protocol, ...form })
  const busy = adding || removing

  return (
    <ActionDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      wide
      title={address ? t("portsTitle", { address: address.address }) : ""}
      description={t("portsDescription", { appbox: appboxName })}
      error={error}
      cancelLabel={tCommon("close")}
      cancelDisabled={busy}
      // Without the form, the first control is a port's Remove button.
      cancelAutoFocus={full || appsHere.length === 0}
      onCancel={() => onOpenChange(false)}
      confirmLabel={t("addPort")}
      confirmLoading={adding}
      confirmDisabled={busy || full || !request}
      onConfirm={() => request && onAdd(request, () => setForm(EMPTY_FORM))}
    >
      {full ? (
        <Banner
          size="sm"
          icon={<InfoIcon weight="fill" />}
          text={t("portsFull", { max: MAX_FORWARDS })}
        />
      ) : appsHere.length === 0 ? (
        <p className="text-kumo-subtle">{t("portsNoApps")}</p>
      ) : (
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-base font-medium">
            {t("addPortTitle")}
          </legend>
          <div className="grid items-start gap-3 sm:grid-cols-3">
            <Select
              label={t("protocol")}
              className="w-full"
              value={protocol}
              onValueChange={(value) =>
                (value === "tcp" || value === "udp") && setProtocol(value)
              }
              renderValue={(value) => String(value).toUpperCase()}
            >
              <Select.Option value="tcp">TCP</Select.Option>
              <Select.Option value="udp">UDP</Select.Option>
            </Select>
            <Input
              type="number"
              min={1}
              max={65535}
              label={t("port")}
              value={form.portFrom}
              onChange={(event) => set({ portFrom: event.target.value })}
            />
            <Input
              type="number"
              min={1}
              max={65535}
              label={t("lastPort")}
              description={t("lastPortHint")}
              value={form.portTo}
              onChange={(event) => set({ portTo: event.target.value })}
            />
          </div>
          <div className="grid items-start gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Select
                label={t("app")}
                className="w-full"
                placeholder={t("chooseApp")}
                value={form.appId === null ? null : String(form.appId)}
                onValueChange={(value) =>
                  value !== null && set({ appId: Number(value) })
                }
                renderValue={(value) => {
                  const app = appsHere.find((a) => String(a.id) === value)
                  return app ? <AppOption app={app} /> : null
                }}
              >
                {appsHere.map((app) => (
                  <Select.Option key={app.id} value={String(app.id)}>
                    <AppOption app={app} />
                  </Select.Option>
                ))}
              </Select>
            </div>
            <Input
              type="number"
              min={1}
              max={65535}
              label={t("appPort")}
              description={range ? t("samePorts") : t("appPortHint")}
              placeholder={range ? undefined : form.portFrom}
              disabled={range}
              value={range ? "" : form.targetPort}
              onChange={(event) => set({ targetPort: event.target.value })}
            />
          </div>
        </fieldset>
      )}

      {forwards.length === 0 ? (
        <p className="text-kumo-subtle">{t("portsNone")}</p>
      ) : (
        <div className="grid gap-1.5">
          <span className="text-kumo-subtle">
            {t("portsUsed", {
              count: forwards.length,
              max: MAX_FORWARDS
            })}
          </span>
          <div className="max-h-64 overflow-auto rounded-lg ring ring-kumo-hairline">
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{t("port")}</Table.Head>
                  <Table.Head className="w-full">{t("app")}</Table.Head>
                  <Table.Head className="whitespace-nowrap">
                    {t("appPort")}
                  </Table.Head>
                  <Table.Head>
                    <span className="sr-only">{tCommon("actions")}</span>
                  </Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {forwards.map((forward) => {
                  const ports = forwardPorts(forward)
                  const app = apps.find((a) => a.id === forward.instance_id)
                  const name =
                    app?.display_name ||
                    t("unknownApp", { id: forward.instance_id })
                  return (
                    <Table.Row key={forward.id}>
                      <Table.Cell className="font-mono text-[0.9em] whitespace-nowrap">
                        {ports}
                      </Table.Cell>
                      <Table.Cell className="max-w-0 min-w-24">
                        <span className="flex min-w-0 items-center gap-2">
                          <AppIcon icon={app?.icon_image ?? ""} name={name} />
                          <span className="truncate">{name}</span>
                        </span>
                      </Table.Cell>
                      <Table.Cell className="whitespace-nowrap">
                        {forward.port_to === forward.port_from ? (
                          <span className="font-mono text-[0.9em]">
                            {forward.target_port}
                          </span>
                        ) : (
                          <span className="text-kumo-subtle">
                            {t("samePorts")}
                          </span>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          size="sm"
                          shape="square"
                          variant="ghost"
                          aria-label={t("removePort", { ports })}
                          icon={TrashIcon}
                          disabled={busy}
                          onClick={() => onRemove(forward)}
                        />
                      </Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
          </div>
        </div>
      )}
    </ActionDialog>
  )
}
