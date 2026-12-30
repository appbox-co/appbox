"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import {
  Badge,
  Banner,
  Button,
  cn,
  Empty,
  Select,
  Table
} from "@cloudflare/kumo"
import {
  CopyIcon,
  GlobeIcon,
  InfoIcon,
  NetworkIcon
} from "@phosphor-icons/react"
import { EMPTY_IN_CARD } from "../shared"
import { AppIcon } from "../ui/app-icon"
import { Panel } from "../ui/panel"
import { AppPageHeader } from "./app-page-header"
import type { AppIcons } from "./catalogue"
import { Stage, useSceneScript } from "./scene"

/** Addresses from the ranges reserved for documentation. */
const OWN = "203.0.113.24"
const SHARED = "198.51.100.7"
const APP = "Teamspeak 3 Server"

const OWN_Y = 44
const SHARED_Y = 126
/** The app that gets the address, then two that keep sharing. */
const APPS = [
  { name: APP, label: "TeamSpeak", y: 44 },
  { name: "Plex", label: "Plex", y: 98 },
  { name: "Nextcloud", label: "Nextcloud", y: 148 }
]

/** From the internet, through one of the two addresses, to an app. */
const route = (via: number, y: number) =>
  `M88 85 C 130 85, 146 ${via}, 190 ${via} L 356 ${via} C 392 ${via}, 404 ${y}, 440 ${y}`

function Packet({
  path,
  dur,
  phase,
  back,
  own
}: {
  path: string
  dur: number
  phase: number
  back?: boolean
  own: boolean
}) {
  return (
    <circle className={cn("ks-pkt", !own && "ks-shared")} r={own ? 3.5 : 2.75}>
      <animateMotion
        path={path}
        dur={`${dur}s`}
        begin={`${-phase}s`}
        repeatCount="indefinite"
        {...(back
          ? { keyPoints: "1;0", keyTimes: "0;1", calcMode: "linear" }
          : {})}
      />
    </circle>
  )
}

/**
 * An app's page while it gets an address of its own, under a diagram of the
 * address each app answers on.
 */
export function Ipv4Scene({ icons }: { icons: AppIcons }) {
  const t = useTranslations("kumo.ipv4")
  const tHome = useTranslations("kumo.home")
  const tCommon = useTranslations("kumo.common")
  const sceneRef = useRef<HTMLDivElement>(null)
  const [assigned, setAssigned] = useState(true)
  const [gone, setGone] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pressed, setPressed] = useState<"open" | "assign" | null>(null)

  useSceneScript(sceneRef, async (sleep) => {
    const press = async (button: "open" | "assign") => {
      setPressed(button)
      await sleep(160)
      setPressed(null)
    }
    for (;;) {
      await sleep(5200)
      setGone(true)
      await sleep(350)
      setAssigned(false)
      setGone(false)
      await sleep(2400)
      await press("open")
      setDialog(true)
      await sleep(2800)
      await press("assign")
      setSaving(true)
      await sleep(700)
      setDialog(false)
      setAssigned(true)
      await sleep(200)
      setSaving(false)
    }
  })

  const own = (index: number) => assigned && index === 0

  return (
    <Stage width={620} height={570} sceneRef={sceneRef}>
      <svg viewBox="0 0 620 570" className="ks-graph">
        {APPS.map((app, index) => (
          <path
            key={app.name}
            className={cn(
              "ks-wire ks-route",
              index === 0 && assigned && "ks-off"
            )}
            d={route(SHARED_Y, app.y)}
          />
        ))}
        <path
          className={cn("ks-wire ks-route ks-bridge", !assigned && "ks-off")}
          d={route(OWN_Y, APPS[0].y)}
        />
        {APPS.map((app, index) => {
          const path = route(own(index) ? OWN_Y : SHARED_Y, app.y)
          return (
            <g key={`${app.name}-${own(index)}`} className="ks-traffic">
              <Packet
                path={path}
                dur={3}
                phase={index * 0.9}
                own={own(index)}
              />
              <Packet
                path={path}
                dur={3.4}
                phase={1.4 + index * 0.7}
                back
                own={own(index)}
              />
            </g>
          )
        })}
      </svg>
      <div className="ks-node" style={{ left: 62, top: 95 }}>
        <span className="ks-ic">
          <GlobeIcon size={24} />
        </span>
        {tHome("internet")}
      </div>
      <div
        className={cn("ks-addr", assigned ? "ks-own" : "ks-idle")}
        style={{ left: 273, top: OWN_Y }}
      >
        <span className={cn(assigned && "text-kumo-brand")}>
          {tHome("ownAddress")}
        </span>
        <span className="font-mono text-kumo-default">{OWN}</span>
      </div>
      <div className="ks-addr" style={{ left: 273, top: SHARED_Y }}>
        <span>{tHome("sharedAddress")}</span>
        <span className="font-mono text-kumo-default">{SHARED}</span>
      </div>
      {APPS.map((app, index) => (
        <div
          key={app.name}
          className={cn("ks-chip", own(index) && "ks-own")}
          style={{ left: 440, top: app.y }}
        >
          <AppIcon
            icon={icons[app.name] ?? ""}
            name={app.name}
            className="size-7"
          />
          {app.label}
        </div>
      ))}

      <div
        className="ks-abs ks-pagecard"
        style={{ left: 10, top: 196, width: 600 }}
      >
        <AppPageHeader name={APP} icon={icons[APP] ?? ""} status="online" />
        <Panel
          title={t("title")}
          count={assigned ? 1 : 0}
          action={
            <Button size="sm" className={cn(pressed === "open" && "ks-press")}>
              {t("assignAddress")}
            </Button>
          }
          flush
        >
          <div
            className={cn(
              "ks-swap grid h-[168px] content-start",
              gone && "ks-gone"
            )}
          >
            {assigned ? (
              <Table>
                <Table.Header>
                  <Table.Row>
                    <Table.Head>{t("address")}</Table.Head>
                    <Table.Head className="w-full">{t("traffic")}</Table.Head>
                    <Table.Head />
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  <Table.Row>
                    <Table.Cell>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[0.9em] whitespace-nowrap">
                          {OWN}
                        </span>
                        <Button
                          size="sm"
                          shape="square"
                          variant="ghost"
                          aria-label={t("copy", { address: OWN })}
                          icon={CopyIcon}
                        />
                        <Badge variant="secondary">{t("primary")}</Badge>
                      </span>
                    </Table.Cell>
                    <Table.Cell className="whitespace-nowrap">
                      {t("inOut")}
                    </Table.Cell>
                    <Table.Cell>
                      <span className="flex justify-end gap-1.5">
                        <Button size="sm">{t("unassign")}</Button>
                      </span>
                    </Table.Cell>
                  </Table.Row>
                </Table.Body>
              </Table>
            ) : (
              <Empty
                className={EMPTY_IN_CARD}
                size="sm"
                icon={<NetworkIcon size={32} />}
                title={t("emptyApp")}
                description={t("emptyAppDescription")}
              />
            )}
          </div>
        </Panel>
        <div className={cn("ks-backdrop", !dialog && "ks-off")} />
      </div>

      {/* Centred, as the dashboard's dialogs are */}
      <div
        className={cn(
          "ks-abs ks-dialog-pos inset-0 flex items-center justify-center",
          !dialog && "ks-closed"
        )}
      >
        <div className="ks-lift grid w-[512px] grid-cols-1 gap-5 rounded-xl bg-kumo-base px-6 py-5 text-kumo-default">
          <div className="grid grid-cols-1 gap-1.5">
            <h2 className="text-lg font-semibold">
              {t("assignToAppTitle", { app: APP })}
            </h2>
            <p className="text-kumo-subtle">{t("assignDescription")}</p>
          </div>
          <Select
            label={t("address")}
            className="w-full"
            value={OWN}
            renderValue={() => (
              <span className="font-mono text-[0.9em]">{OWN}</span>
            )}
          >
            <Select.Option value={OWN}>{OWN}</Select.Option>
          </Select>
          <Banner
            size="sm"
            icon={<InfoIcon weight="fill" />}
            text={t("timingDocker", { app: APP })}
          />
          <div className="grid gap-1.5">
            <p className="text-kumo-subtle">
              {t("firstIsPrimary", { target: APP })}
            </p>
            <p className="text-kumo-subtle">
              {t("disconnects", { target: APP })}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button>{tCommon("cancel")}</Button>
            <Button
              variant="primary"
              loading={saving}
              className={cn(pressed === "assign" && "ks-press")}
            >
              {t("assign")}
            </Button>
          </div>
        </div>
      </div>
    </Stage>
  )
}
