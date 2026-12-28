import type { CSSProperties, ReactNode } from "react"
import type { Icon } from "@phosphor-icons/react"
import { AppIcon } from "../ui/app-icon"

/** App icons that drift at the band's edges, and where each sits. */
const FLOATERS = [
  { name: "Plex", x: 4, y: 50, r: -12, d: 0 },
  { name: "Nextcloud", x: 12, y: 200, r: 9, d: 1.2 },
  { name: "Jellyfin", x: 5, y: 330, r: -6, d: 2.1 },
  { name: "n8n", x: 86, y: 60, r: 8, d: 0.6 },
  { name: "Immich", x: 92, y: 210, r: -10, d: 1.7 },
  { name: "OpenClaw", x: 84, y: 320, r: 12, d: 2.6 }
]

export interface TickerItem {
  icon: Icon
  text: string
}

/**
 * The violet band that closes a public page: a heading, a line, its buttons
 * and, on the home page, a ticker of what every plan includes.
 */
export function ClosingBand({
  icons,
  heading,
  text,
  actions,
  ticker = []
}: {
  /** App name → icon file, for the floating icons. */
  icons: Record<string, string>
  heading: string
  text: ReactNode
  /** The band's buttons, styled `ks-btn-white` and `ks-btn-clear`. */
  actions: ReactNode
  ticker?: TickerItem[]
}) {
  return (
    <section className="ks-cell ks-closing">
      <div className="ks-band">
        <div className="ks-floaters" aria-hidden="true">
          {FLOATERS.map((floater) => (
            <span
              key={floater.name}
              className="ks-float"
              style={
                {
                  "--x": `${floater.x}%`,
                  "--y": `${floater.y}px`,
                  "--r": `${floater.r}deg`,
                  "--d": `${floater.d}s`
                } as CSSProperties
              }
            >
              <AppIcon
                icon={icons[floater.name] ?? ""}
                name={floater.name}
                className="size-8 rounded-[7px] ring-0"
              />
            </span>
          ))}
        </div>
        <h2 className="ks-band-h">{heading}</h2>
        <p className="ks-band-p">{text}</p>
        <div className="ks-band-ctas">{actions}</div>
        {ticker.length > 0 && (
          <div className="ks-ticker" aria-hidden="true">
            <div className="ks-ticker-in">
              {/* It loops at its middle, so each half has to be wider than the band */}
              {[...ticker, ...ticker, ...ticker, ...ticker].map(
                (item, index) => (
                  <span key={index}>
                    <item.icon size={16} />
                    {item.text}
                  </span>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
