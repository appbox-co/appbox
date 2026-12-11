import type { ReactNode } from "react"

/**
 * One section of the public app page: a heading and its content on the page
 * itself, not in a card. Hairlines divide one row from the next.
 */
export function AppRow({
  title,
  count,
  id,
  children
}: {
  title: string
  /** Shown beside the title, such as the number of versions. */
  count?: number
  id?: string
  children: ReactNode
}) {
  return (
    <section id={id} className="ks-app-row">
      <div className="ks-app-row-head">
        <h2 className="ks-app-row-title">{title}</h2>
        {count !== undefined && (
          <span className="ks-app-row-count">{count}</span>
        )}
      </div>
      {children}
    </section>
  )
}

/** One hairline around a table, which scrolls sideways when it is too wide. */
export const TABLE_FRAME =
  "overflow-x-auto rounded-lg bg-kumo-base ring ring-kumo-hairline"
