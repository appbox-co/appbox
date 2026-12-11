"use client"

import { createContext, useContext, useState, type ReactNode } from "react"

/*
 * The <Tabs> an article's MDX can use, with the same parts as the current
 * design's (Tabs, TabsList, TabsTrigger, TabsContent), drawn as Kumo's
 * segmented tabs.
 */

const Current = createContext<{
  value: string | undefined
  setValue: (value: string) => void
}>({ value: undefined, setValue: () => {} })

export function Tabs({
  defaultValue,
  children
}: {
  defaultValue?: string
  children?: ReactNode
}) {
  const [value, setValue] = useState(defaultValue)
  return (
    <Current.Provider value={{ value, setValue }}>
      <div className="ks-article-tabs">{children}</div>
    </Current.Provider>
  )
}

export function TabsList({ children }: { children?: ReactNode }) {
  return (
    <div role="tablist" className="ks-article-tablist">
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
  return (
    <button
      type="button"
      role="tab"
      aria-selected={current.value === value}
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
    <div role="tabpanel">{children}</div>
  ) : null
}
