"use client"

import { useState } from "react"
import Image from "next/image"
import { Button, Dialog } from "@cloudflare/kumo"
import { ArrowsOutSimpleIcon, XIcon } from "@phosphor-icons/react"
import type { AlternativeOption } from "./alternatives-data"

const COPY = {
  expand: (name: string) => `View the ${name} screenshot full size`,
  close: "Close"
} as const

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
  const [open, setOpen] = useState(false)
  const [tall, setTall] = useState(false)

  return (
    <figure className="ks-alt-fig">
      <button
        type="button"
        className="ks-alt-shot group"
        aria-label={COPY.expand(name)}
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

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog
          size="xl"
          className="p-4 sm:top-8 sm:w-[min(96rem,calc(100vw_-_2rem),calc((100dvh_-_15rem)_*_16_/_9_+_2rem))]"
        >
          <div className="grid grid-cols-1 gap-3">
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="min-w-0 truncate text-base font-semibold">
                {name}
              </Dialog.Title>
              <Dialog.Close
                render={
                  <Button
                    variant="ghost"
                    shape="square"
                    icon={XIcon}
                    aria-label={COPY.close}
                  />
                }
              />
            </div>
            <div className="relative aspect-video overflow-hidden rounded-lg bg-kumo-tint">
              <Image
                src={shot.src}
                alt={shot.alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
            {(shot.caption || shot.alt) && (
              <Dialog.Description className="text-kumo-subtle">
                {shot.caption || shot.alt}
              </Dialog.Description>
            )}
          </div>
        </Dialog>
      </Dialog.Root>
    </figure>
  )
}
