import type { ReactNode } from "react"
import Image from "next/image"
import { cn } from "@cloudflare/kumo"
import type { Icon } from "@phosphor-icons/react"

const TILE =
  "flex size-12 items-center justify-center rounded-xl bg-kumo-base shadow-xs ring ring-kumo-line"

/**
 * An app and Appbox with a dashed line between them, as in the home page's
 * diagrams. The line is red when the two didn't connect.
 */
export function Connection({
  icon: AppIcon,
  broken = false
}: {
  icon: Icon
  broken?: boolean
}) {
  return (
    <div className="flex items-center" aria-hidden="true">
      <span className={cn(TILE, "text-kumo-subtle")}>
        <AppIcon size={24} />
      </span>
      <span
        className={cn(
          "w-12 border-t border-dashed",
          broken ? "border-kumo-danger" : "border-kumo-brand"
        )}
      />
      <span className={TILE}>
        <Image src="/icon-dark.svg" alt="" width={24} height={24} />
      </span>
    </div>
  )
}

/** A page with one thing to say: what happened, and what to do about it. */
export function ConnectionStatus({
  icon,
  broken,
  title,
  description,
  children
}: {
  icon: Icon
  broken?: boolean
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="grid justify-items-start gap-6">
      <Connection icon={icon} broken={broken} />
      <div className="grid gap-1.5">
        <h1 className="text-2xl font-semibold text-balance">{title}</h1>
        <p className="text-kumo-subtle text-pretty">{description}</p>
      </div>
      {children}
    </div>
  )
}
