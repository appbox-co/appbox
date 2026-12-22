"use client"

import {
  createContext,
  useContext,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode
} from "react"

/*
 * The <Tabs> an article's MDX can use, with the same parts as the current
 * design's (Tabs, TabsList, TabsTrigger, TabsContent), drawn as Kumo's
 * segmented tabs. The arrow keys move between tabs.
 */

const Current = createContext<{
  id: string
  value: string | undefined
  setValue: (value: string) => void
}>({ id: "", value: undefined, setValue: () => {} })

export function Tabs({
  defaultValue,
  children
}: {
  defaultValue?: string
  children?: ReactNode
}) {
  const id = useId()
  const [value, setValue] = useState(defaultValue)
  return (
    <Current.Provider value={{ id, value, setValue }}>
      <div className="ks-article-tabs">{children}</div>
    </Current.Provider>
  )
}

/** Left and Right (or Home and End) choose the tab beside the current one. */
function moveBetweenTabs(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')
  ]
  const at = tabs.indexOf(document.activeElement as HTMLButtonElement)
  const to = {
    ArrowRight: at + 1,
    ArrowLeft: at - 1,
    Home: 0,
    End: tabs.length - 1
  }[event.key]
  if (at < 0 || to === undefined) return
  event.preventDefault()
  const tab = tabs[(to + tabs.length) % tabs.length]
  tab.focus()
  tab.click()
}

export function TabsList({ children }: { children?: ReactNode }) {
  return (
    <div
      role="tablist"
      className="ks-article-tablist"
      onKeyDown={moveBetweenTabs}
    >
      {children}
    </div>
  )
}

export function TabsTrigger({
  value,
  children
}: {
  value: string
  children?: ReactNode
}) {
  const current = useContext(Current)
  const selected = current.value === value
  return (
    <button
      type="button"
      role="tab"
      id={`${current.id}-tab-${value}`}
      aria-controls={`${current.id}-panel-${value}`}
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      onClick={() => current.setValue(value)}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  value,
  children
}: {
  value: string
  children?: ReactNode
}) {
  const current = useContext(Current)
  return current.value === value ? (
    <div
      role="tabpanel"
      id={`${current.id}-panel-${value}`}
      aria-labelledby={`${current.id}-tab-${value}`}
      tabIndex={0}
    >
      {children}
    </div>
  ) : null
}
