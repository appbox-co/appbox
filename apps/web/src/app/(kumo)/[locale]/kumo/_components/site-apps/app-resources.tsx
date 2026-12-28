"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn, Link as KumoLink, Slider } from "@cloudflare/kumo"
import { SparkleIcon } from "@phosphor-icons/react"
import {
  BOOST_CAP,
  BOOST_MAX_SLOTS,
  BOOST_STEP,
  calcMultiplier,
  formatFixed
} from "../install/logic"
import { kumoRoutes } from "../kumo-routes"
import { gigabytes, type BaseResources } from "./app-page"
import { AppRow } from "./app-row"

const BOOST_DOCS = kumoRoutes.doc("platform/app-boost")

/** Labels under the slider at each whole multiple, as in the install dialog. */
const MILESTONES = Array.from({ length: BOOST_CAP }, (_, index) =>
  Math.round(index / BOOST_STEP)
)

/** One figure in a strip of figures divided by hairlines. */
function Stat({
  label,
  value,
  note
}: {
  label: string
  value: string
  note: string
}) {
  return (
    <div className="ks-stat">
      <span className="text-sm text-kumo-subtle">{label}</span>
      <span className="ks-stat-value">{value}</span>
      <span className="text-sm text-kumo-subtle">{note}</span>
    </div>
  )
}

/**
 * What the app needs, and what boost slots add: figures that follow a boost
 * slider, worked out the way the install dialog's Resource Preview is.
 */
export function ResourcesRow({
  appName,
  base
}: {
  appName: string
  base: BaseResources
}) {
  const t = useTranslations("kumo.appPage")
  const tBoost = useTranslations("appstore.install.boost")
  const [boost, setBoost] = useState(0)
  // The glide starts with the first change, as in the install dialog.
  const [glide, setGlide] = useState(false)

  if (!base.memory && !base.cpus) {
    return (
      <AppRow title={t("resources")}>
        <p>{t("unboostable", { name: appName, slots: base.slots })}</p>
      </AppRow>
    )
  }

  const multiplier = calcMultiplier(boost, BOOST_STEP, BOOST_CAP)
  // Which of memory and CPU the app has a limit for, and so boost adds to.
  const kind =
    base.memory && base.cpus ? "Both" : base.memory ? "Memory" : "Cpus"

  return (
    <AppRow title={t("resources")}>
      <div className="grid gap-5">
        <p>
          {t(`intro${kind}`, {
            name: appName,
            memory: gigabytes(base.memory),
            cpus: base.cpus,
            slots: base.slots
          })}
        </p>

        <div className="ks-stats">
          {base.memory > 0 && (
            <Stat
              label={t("memory")}
              value={gigabytes(base.memory * multiplier)}
              note={
                boost
                  ? t("fromBoost", {
                      amount: gigabytes(base.memory * (multiplier - 1))
                    })
                  : t("withoutBoost")
              }
            />
          )}
          {base.cpus > 0 && (
            <Stat
              label={tBoost("cpus")}
              value={formatFixed(base.cpus * multiplier)}
              note={
                boost
                  ? t("fromBoost", {
                      amount: formatFixed(base.cpus * (multiplier - 1))
                    })
                  : t("withoutBoost")
              }
            />
          )}
          <Stat
            label={t("slotsUsed")}
            value={String(base.slots + boost)}
            note={
              boost
                ? t("slotsPlusBoost", { slots: base.slots, boost })
                : t("withoutBoost")
            }
          />
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 font-medium">
              <SparkleIcon
                aria-hidden="true"
                size={16}
                className="text-kumo-brand"
              />
              {t("boostSlots")}
            </span>
            <span className="font-medium tabular-nums">
              {t("boostCount", { count: boost })} · {formatFixed(multiplier)}x
            </span>
          </div>
          <Slider<number>
            className={cn(glide && "kumo-slider-glide")}
            value={boost}
            min={0}
            max={BOOST_MAX_SLOTS}
            step={1}
            largeStep={Math.ceil(BOOST_MAX_SLOTS / 10)}
            getAriaLabel={() => t("boostSlots")}
            onValueChange={(next) => {
              setGlide(true)
              setBoost(next)
            }}
          />
          {/* Inset by the track's padding plus half a thumb, as in the install dialog. */}
          <div className="relative mx-[11px] h-5" aria-hidden="true">
            {MILESTONES.map((slots) => (
              <span
                key={slots}
                className="absolute -translate-x-1/2 text-sm text-kumo-subtle tabular-nums rtl:translate-x-1/2"
                style={{
                  insetInlineStart: `${(slots / BOOST_MAX_SLOTS) * 100}%`
                }}
              >
                {formatFixed(calcMultiplier(slots, BOOST_STEP, BOOST_CAP))}x
              </span>
            ))}
          </div>
        </div>

        <p className="text-sm text-kumo-subtle">
          {t(`note${kind}`)}{" "}
          <KumoLink href={BOOST_DOCS}>{t("howBoostWorks")}</KumoLink>
        </p>
      </div>
    </AppRow>
  )
}
