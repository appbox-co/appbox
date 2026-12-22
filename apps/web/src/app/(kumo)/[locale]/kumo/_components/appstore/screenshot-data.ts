/*
 * Screenshot data for the App Store and the public app pages. A plain module,
 * so server pages can call it as well as client components.
 */
import type {
  ScreenshotImage,
  ScreenshotsBlock
} from "@/types/marketing-blocks"

const SCREENSHOT_BASE_URL = "https://api.appbox.co/assets/images/apps/"

export function screenshotUrl(src: string): string {
  if (src.startsWith("http://") || src.startsWith("https://")) return src
  return `${SCREENSHOT_BASE_URL}${src}`
}

/**
 * File names of screenshots that show Appbox itself (the store listing, the
 * installed app's overview, its ports) rather than the app. A guess from how
 * the catalogue names its files today; a flag on the image would be better.
 */
const APPBOX_SHOT =
  /(appbox-overview|appbox-store|appbox-ports|appstore|installed-overview|install-modal|overview-ssh|ports-tab)/i

/** The app's own screens first, pictures of Appbox after; otherwise catalogue order. */
function appShotsFirst(images: ScreenshotImage[]): ScreenshotImage[] {
  const own = images.filter((image) => !APPBOX_SHOT.test(image.src))
  const appbox = images.filter((image) => APPBOX_SHOT.test(image.src))
  return [...own, ...appbox]
}

/**
 * Screenshots live in the app's marketing blocks, which may arrive as JSON
 * text. The first one returned is the app's cover image.
 */
export function extractScreenshots(raw: unknown): ScreenshotImage[] {
  let blocks = raw
  if (typeof blocks === "string") {
    try {
      blocks = JSON.parse(blocks)
    } catch {
      return []
    }
  }
  if (!Array.isArray(blocks)) return []

  return appShotsFirst(
    blocks
      .filter(
        (block): block is ScreenshotsBlock =>
          typeof block === "object" &&
          block !== null &&
          block.type === "screenshots" &&
          Array.isArray(block.images)
      )
      .flatMap((block) => block.images)
  )
}
