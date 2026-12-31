"use client"

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject
} from "react"
import { cn } from "@cloudflare/kumo"

/** Waits, then keeps waiting while the scene is off screen. */
export type Sleep = (ms: number) => Promise<void>

/**
 * Pauses an element's CSS and SVG animations while it is off screen, and
 * reports each change.
 */
function watchVisibility(
  element: HTMLElement,
  onChange: (visible: boolean) => void
) {
  const svgs = () => [...element.querySelectorAll("svg")]
  const observer = new IntersectionObserver(
    ([entry]) => {
      element.classList.toggle("ks-paused", !entry.isIntersecting)
      svgs().forEach((svg) =>
        entry.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()
      )
      onChange(entry.isIntersecting)
    },
    { threshold: 0.15 }
  )
  observer.observe(element)
  return () => observer.disconnect()
}

const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches

const pauseSvgs = (element: HTMLElement) =>
  element.querySelectorAll("svg").forEach((svg) => svg.pauseAnimations())

/** For animations that run by themselves (CSS, SVG): stop them off screen. */
export function usePauseOffscreen(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (reducedMotion()) {
      pauseSvgs(element)
      return
    }
    return watchVisibility(element, () => {})
  }, [ref])
}

class SceneStopped extends Error {}

/**
 * Runs a scene's script once it first comes on screen. The script is one
 * long-lived async function with its own loop; `sleep` holds it while the
 * scene is off screen and ends it when the component unmounts. With reduced
 * motion the scene keeps its first frame and the script never runs.
 */
export function useSceneScript(
  ref: RefObject<HTMLElement | null>,
  script: (sleep: Sleep) => Promise<void>
) {
  // The script only calls state setters, which never change, so the first one is kept.
  const scriptRef = useRef(script)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (reducedMotion()) {
      pauseSvgs(element)
      return
    }

    let stopped = false
    let visible = false
    let started = false
    let wake = () => {}

    const sleep: Sleep = async (ms) => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      while (!visible && !stopped) {
        await new Promise<void>((resolve) => (wake = resolve))
      }
      if (stopped) throw new SceneStopped()
    }

    const unwatch = watchVisibility(element, (isVisible) => {
      visible = isVisible
      if (!isVisible) return
      wake()
      if (started) return
      started = true
      scriptRef.current(sleep).catch((error) => {
        if (!(error instanceof SceneStopped)) throw error
      })
    })

    return () => {
      stopped = true
      wake()
      unwatch()
    }
  }, [ref])
}

/**
 * The largest a scene is drawn, as a share of the dashboard's real size: just
 * under it, so the scenes read as pictures of the product beside the page copy
 * (chosen on 24 Nov 2026, between 0.75 and full size).
 */
const SCENE_SCALE = 0.975

/**
 * A fixed-size illustration, drawn at `width` × `height` and scaled to the
 * width of its cell, at most `SCENE_SCALE`. It is a picture of the dashboard,
 * so it is hidden from assistive technology and can't be focused or clicked.
 */
export function Stage({
  width,
  height,
  sceneRef,
  children
}: {
  width: number
  height: number
  sceneRef: RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  return (
    <div
      className="ks-stage"
      style={
        {
          "--w": `${width}px`,
          "--ar": `${width} / ${height}`,
          maxWidth: width * SCENE_SCALE
        } as CSSProperties
      }
    >
      <div
        ref={sceneRef}
        className="ks-scene"
        style={{ width, height }}
        aria-hidden="true"
        inert
      >
        {children}
      </div>
    </div>
  )
}

/**
 * A dialog open over the scene, laid out and sized as `ActionDialog` is, and
 * near the top as Kumo places dialogs. There it stays clear of the fade at the
 * bottom of the picture.
 */
export function SceneDialog({
  open,
  title,
  description,
  wide = false,
  children
}: {
  open: boolean
  title: string
  description: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "ks-abs ks-dialog-pos inset-0 flex items-start justify-center pt-5",
        !open && "ks-closed"
      )}
    >
      <div
        className={cn(
          "ks-lift grid grid-cols-1 gap-5 rounded-xl bg-kumo-base px-6 py-5 text-kumo-default",
          wide ? "w-[512px]" : "w-96"
        )}
      >
        <div className="grid grid-cols-1 gap-1.5">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-kumo-subtle">{description}</p>
        </div>
        {children}
      </div>
    </div>
  )
}

/** A dot that travels along `path`, or `back` from its end, over and over. */
export function Packet({
  path,
  dur,
  phase,
  back = false,
  r = 3.5,
  className
}: {
  path: string
  /** Seconds one trip takes. */
  dur: number
  /** Seconds into the trip at which it starts. */
  phase: number
  back?: boolean
  r?: number
  className?: string
}) {
  return (
    <circle className={cn("ks-pkt", className)} r={r}>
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
