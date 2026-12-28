import type { ReactNode } from "react"
import { PlusIcon } from "@phosphor-icons/react"

export interface BandQuestion {
  /** For links that open this question. */
  id?: string
  question: string
  answer: ReactNode
}

/**
 * Questions in a band of their own, as on cloudflare.com/community: a centred
 * heading, one column of questions that open in place, and a plus that turns
 * to a cross.
 */
export function QuestionBand({
  id,
  title,
  intro,
  items
}: {
  /** For links to the band, such as /#faq. */
  id?: string
  title: string
  intro?: string
  items: BandQuestion[]
}) {
  return (
    <section id={id} className="ks-cell ks-faq-band">
      <h2 className="ks-h2">{title}</h2>
      {intro && <p className="ks-faq-intro">{intro}</p>}
      <div className="ks-qs">
        {items.map((item) => (
          <details key={item.question} id={item.id} className="ks-q">
            <summary>
              {item.question}
              <PlusIcon aria-hidden="true" size={20} className="ks-q-icon" />
            </summary>
            <div className="ks-q-answer">{item.answer}</div>
          </details>
        ))}
      </div>
    </section>
  )
}
