"use client"

import { useState } from "react"
import { cn, Link as KumoLink, Slider } from "@cloudflare/kumo"
import { SparkleIcon } from "@phosphor-icons/react"
import { kumoRoutes } from "../kumo-routes"
import {
  BOOST_CAP,
  BOOST_MAX_SLOTS,
  BOOST_STEP,
  calcMultiplier,
  formatFixed
} from "../install/logic"
import { gigabytes, slotCount, type BaseResources } from "./app-page"
import { AppRow } from "./app-row"

const COPY = {
  title: "Resources",
  unboostable: (name: string, slots: number) =>
    `${name} runs with no memory or CPU limit and uses ${slotCount(slots)}, so boost slots don't change it.`,
  intro: (name: string, needs: string, slots: number) =>
    `${name} ${needs}, and uses ${slotCount(slots)}. Move the slider to see what boost slots add.`,
  memory: "Memory",
  cpus: "CPUs",
  slotsUsed: "App slots used",
  withoutBoost: "Without boost",
  fromBoost: (amount: string) => `+${amount} from boost`,
  slotsPlusBoost: (slots: number, boost: number) =>
    `${slotCount(slots)} + ${boost} boost`,
  boostSlots: "Boost slots",
  boostCount: (count: number) => `${count} slot${count === 1 ? "" : "s"}`,
  note: (gains: string, noCpuLimit: boolean) =>
    `Each boost slot adds 10% to its ${gains}, up to 8x${
      noCpuLimit ? "; with no CPU limit, boost adds memory only" : ""
    }. Boost slots come out of your plan's app slots, and you can change them after you install.`,
  howBoostWorks: "How App Boost works"
} as const

const BOOST_DOCS = kumoRoutes.doc("platform/app-boost")

/** Labels under the slider at each whole multiple, as in the install dialog. */
const MILESTONES = Array.from({ length: BOOST_CAP }, (_, index) =>
  Math.round(index / BOOST_STEP)
)

/** "needs at least 4 GB of memory, has no CPU limit" */
function needsOf({ memory, cpus }: BaseResources) {
  if (memory && cpus)
    return `needs at least ${gigabytes(memory)} of memory and ${cpus} CPUs`
  if (memory)
    return `needs at least ${gigabytes(memory)} of memory, has no CPU limit`
  return `needs at least ${cpus} CPUs, has no memory limit`
}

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
  const [boost, setBoost] = useState(0)
  // The glide starts with the first change, as in the install dialog.
  const [glide, setGlide] = useState(false)

  if (!base.memory && !base.cpus) {
    return (
      <AppRow title={COPY.title}>
        <p>{COPY.unboostable(appName, base.slots)}</p>
      </AppRow>
    )
  }

  const multiplier = calcMultiplier(boost, BOOST_STEP, BOOST_CAP)
  const gains = [base.memory && "memory", base.cpus && "CPU"]
    .filter(Boolean)
    .join(" and ")

  return (
    <AppRow title={COPY.title}>
      <div className="grid gap-5">
        <p>{COPY.intro(appName, needsOf(base), base.slots)}</p>

        <div className="ks-stats">
          {base.memory > 0 && (
            <Stat
              label={COPY.memory}
              value={gigabytes(base.memory * multiplier)}
              note={
                boost
                  ? COPY.fromBoost(gigabytes(base.memory * (multiplier - 1)))
                  : COPY.withoutBoost
              }
            />
          )}
          {base.cpus > 0 && (
            <Stat
              label={COPY.cpus}
              value={formatFixed(base.cpus * multiplier)}
              note={
                boost
                  ? COPY.fromBoost(formatFixed(base.cpus * (multiplier - 1)))
                  : COPY.withoutBoost
              }
            />
          )}
          <Stat
            label={COPY.slotsUsed}
            value={String(base.slots + boost)}
            note={
              boost ? COPY.slotsPlusBoost(base.slots, boost) : COPY.withoutBoost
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
              {COPY.boostSlots}
            </span>
            <span className="font-medium tabular-nums">
              {COPY.boostCount(boost)} · {formatFixed(multiplier)}x
            </span>
          </div>
          <Slider<number>
            className={cn(glide && "kumo-slider-glide")}
            value={boost}
            min={0}
            max={BOOST_MAX_SLOTS}
            step={1}
            largeStep={Math.ceil(BOOST_MAX_SLOTS / 10)}
            getAriaLabel={() => COPY.boostSlots}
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
          {COPY.note(gains, !base.cpus)}{" "}
          <KumoLink href={BOOST_DOCS}>{COPY.howBoostWorks}</KumoLink>
        </p>
      </div>
    </AppRow>
  )
}
