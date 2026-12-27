"use client"

import type { KeyboardEventHandler, ReactNode } from "react"
import { useTranslations } from "next-intl"
import Image from "next/image"
import { Button, Dialog } from "@cloudflare/kumo"
import { XIcon } from "@phosphor-icons/react"

/**
 * A screenshot at full size: as wide as the screen allows while the whole
 * screenshot still fits its height, with its caption under it. Used by the
 * App Store's screenshots and the alternatives pages.
 */
export function ScreenshotDialog({
  open,
  onOpenChange,
  title,
  src,
  alt,
  caption,
  controls,
  onKeyDown
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  src?: string
  alt: string
  /** Shown under the screenshot; with no caption and no controls, nothing is. */
  caption?: string
  /** Buttons beside the caption, such as previous and next. */
  controls?: ReactNode
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>
}) {
  const tCommon = useTranslations("kumo.common")

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog
        size="xl"
        className="p-4 sm:top-8 sm:w-[min(96rem,calc(100vw_-_2rem),calc((100dvh_-_15rem)_*_16_/_9_+_2rem))]"
      >
        <div className="grid grid-cols-1 gap-3" onKeyDown={onKeyDown}>
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="min-w-0 truncate text-base font-semibold">
              {title}
            </Dialog.Title>
            <Dialog.Close
              render={
                <Button
                  variant="ghost"
                  shape="square"
                  icon={XIcon}
                  aria-label={tCommon("close")}
                />
              }
            />
          </div>

          <div className="relative aspect-video overflow-hidden rounded-lg bg-kumo-tint">
            {src && (
              <Image
                src={src}
                alt={alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            )}
          </div>

          {(caption || controls) && (
            <div className="flex min-h-9 items-center justify-between gap-3">
              <Dialog.Description className="min-w-0 text-kumo-subtle">
                {caption}
              </Dialog.Description>
              {controls}
            </div>
          )}
        </div>
      </Dialog>
    </Dialog.Root>
  )
}
