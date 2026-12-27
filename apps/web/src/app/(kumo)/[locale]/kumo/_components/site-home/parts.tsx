import type { ReactNode } from "react"
import { Link } from "@cloudflare/kumo"
import { ArrowRightIcon, type Icon } from "@phosphor-icons/react"

/** Two-tone heading: one message, its second line in a `<span>`. */
export function Heading({
  children,
  as: Tag = "h2"
}: {
  children: ReactNode
  as?: "h1" | "h2"
}) {
  return <Tag className={Tag === "h1" ? "ks-h1" : "ks-h2"}>{children}</Tag>
}

function FeatureIcon({ icon: IconComponent }: { icon: Icon }) {
  return (
    <IconComponent size={22} className="text-kumo-brand" aria-hidden="true" />
  )
}

/** One fact in a strip of them: an icon, a heading and a line. */
export function Fact({
  icon,
  title,
  children
}: {
  icon: Icon
  title: string
  children: ReactNode
}) {
  return (
    <div className="ks-fact">
      <FeatureIcon icon={icon} />
      <h3>{title}</h3>
      <p className="text-kumo-subtle">{children}</p>
    </div>
  )
}

/** One feature: its heading and text, and an illustration beside them. */
export function FeatureRow({
  id,
  icon,
  heading,
  text,
  more,
  points,
  flip = false,
  scene
}: {
  id?: string
  icon: Icon
  heading: ReactNode
  text: string
  more?: { label: string; href: string }
  points?: { title: string; text: string }[]
  flip?: boolean
  scene: ReactNode
}) {
  return (
    <section id={id} className={`ks-cell ks-row${flip ? " ks-flip" : ""}`}>
      <div className="ks-copy">
        <FeatureIcon icon={icon} />
        <Heading>{heading}</Heading>
        <p className="ks-p text-kumo-subtle">{text}</p>
        {points && (
          <dl className="ks-points">
            {points.map((point) => (
              <div key={point.title}>
                <dt className="font-medium">{point.title}</dt>
                <dd className="mt-0.5 text-kumo-subtle">{point.text}</dd>
              </div>
            ))}
          </dl>
        )}
        {more && (
          <Link href={more.href} className="mt-1">
            {more.label}
            <ArrowRightIcon size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="ks-art">{scene}</div>
    </section>
  )
}
