"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useFormatter } from "next-intl"
import { HeartIcon } from "@phosphor-icons/react"
import {
  useBlogKudos,
  useCreateBlogKudo
} from "@/api/blog/hooks/use-blog-kudos"
import {
  getOrCreateBrowserToken,
  HOVER_CHARGE_MS
} from "@/components/blog/kudos-button"

const COPY = {
  kudos: "Kudos",
  sent: "Kudo sent",
  send: (count: number) => `Send kudos to this post. Current kudos: ${count}.`,
  sentLabel: (count: number) => `Kudos sent. This post has ${count} kudos.`,
  failed: "Could not save your kudos right now."
} as const

/** How long the pop plays once kudos are sent. */
const POP_MS = 900

/**
 * The current blog's kudos, drawn with Kumo: hovering fills the heart and,
 * once it's full, sends kudos and pops. On a touch screen it's press and
 * hold; Enter or Space sends at once. Counts come from the same API, so a
 * post's kudos are the same in both designs.
 */
export function KudosButton({ slug }: { slug: string }) {
  const format = useFormatter()
  const [token, setToken] = useState<string>()
  const { data, isLoading } = useBlogKudos(slug, token)
  const create = useCreateBlogKudo(slug, token)
  const [progress, setProgress] = useState(0)
  const [charging, setCharging] = useState(false)
  const [popping, setPopping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const frame = useRef<number | null>(null)

  const count = data?.count ?? 0
  const sent = data?.hasKudoed ?? false
  const ready = Boolean(token) && !isLoading && !create.isPending && !sent

  // The token lives in localStorage, which the server can't read.
  useEffect(() => {
    const id = requestAnimationFrame(() => setToken(getOrCreateBrowserToken()))
    return () => cancelAnimationFrame(id)
  }, [])

  const stop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
  }
  useEffect(() => stop, [])

  useEffect(() => {
    if (!popping) return
    const timer = setTimeout(() => setPopping(false), POP_MS)
    return () => clearTimeout(timer)
  }, [popping])

  const send = () => {
    if (!ready) return
    stop()
    setCharging(false)
    setError(null)
    create.mutate(undefined, {
      onSuccess: () => {
        setProgress(1)
        setPopping(true)
      },
      onError: (failure) => {
        setProgress(0)
        setError(failure instanceof Error ? failure.message : COPY.failed)
      }
    })
  }

  const charge = () => {
    if (!ready) return
    stop()
    setError(null)
    setCharging(true)
    let start: number | null = null
    const tick = (time: number) => {
      start ??= time
      const next = Math.min((time - start) / HOVER_CHARGE_MS, 1)
      setProgress(next)
      if (next >= 1) send()
      else frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const cancel = () => {
    stop()
    setCharging(false)
    if (!sent && !create.isPending) setProgress(0)
  }

  return (
    <div className="ks-kudos-wrap">
      <button
        type="button"
        className="ks-kudos"
        data-state={sent ? "sent" : charging ? "charging" : undefined}
        data-pop={popping || undefined}
        aria-pressed={sent}
        aria-label={sent ? COPY.sentLabel(count) : COPY.send(count)}
        disabled={!ready}
        style={{ "--kudos": sent ? 1 : progress } as CSSProperties}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") charge()
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") cancel()
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          charge()
        }}
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") cancel()
        }}
        onPointerCancel={cancel}
        onBlur={cancel}
        // A long press would otherwise open the browser's menu.
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          send()
        }}
      >
        <span className="ks-kudos-circle">
          <HeartIcon className="ks-kudos-heart" aria-hidden="true" />
          <HeartIcon
            weight="fill"
            className="ks-kudos-heart ks-kudos-fill"
            aria-hidden="true"
          />
          <span className="ks-kudos-ping" aria-hidden="true" />
        </span>
        <span className="ks-kudos-text" aria-hidden="true">
          <span className="ks-kudos-count">{format.number(count)}</span>
          <span className="ks-blog-date">{sent ? COPY.sent : COPY.kudos}</span>
        </span>
      </button>
      {error && (
        <p role="alert" className="text-sm text-kumo-danger">
          {error}
        </p>
      )}
    </div>
  )
}
