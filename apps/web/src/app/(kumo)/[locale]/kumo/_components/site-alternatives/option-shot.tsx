"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import Image from "next/image"
import { ArrowsOutSimpleIcon } from "@phosphor-icons/react"
import { ScreenshotDialog } from "../appstore/screenshot-dialog"
import type { AlternativeOption } from "./alternatives-data"

/**
 * An option's screenshot beside its text, which opens full size. Phone
 * screenshots fit the frame; wide ones fill it from the top.
 */
export function OptionShot({
  name,
  shot
}: {
  name: string
  shot: NonNullable<AlternativeOption["shot"]>
}) {
  const t = useTranslations("kumo.alternatives")
  const [open, setOpen] = useState(false)
  const [tall, setTall] = useState(false)

  return (
    <figure className="ks-alt-fig">
      <button
        type="button"
        className="ks-alt-shot group"
        aria-label={t("expandShot", { name })}
        onClick={() => setOpen(true)}
      >
        <Image
          src={shot.src}
          alt={shot.alt}
          fill
          sizes="(min-width: 1024px) 560px, 100vw"
          className={tall ? "object-contain" : "object-cover object-top"}
          onLoad={(event) =>
            setTall(
              event.currentTarget.naturalHeight >
                event.currentTarget.naturalWidth
            )
          }
        />
        <span
          aria-hidden="true"
          className="ks-alt-expand flex size-7 items-center justify-center rounded-md bg-kumo-base text-kumo-default shadow-xs ring ring-kumo-line"
        >
          <ArrowsOutSimpleIcon size={14} />
        </span>
      </button>
      {shot.caption && (
        <figcaption className="text-kumo-subtle">{shot.caption}</figcaption>
      )}

      <ScreenshotDialog
        open={open}
        onOpenChange={setOpen}
        title={name}
        src={shot.src}
        alt={shot.alt}
        caption={shot.caption || shot.alt}
      />
    </figure>
  )
}
