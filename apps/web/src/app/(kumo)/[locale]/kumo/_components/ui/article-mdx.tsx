/*
 * How a blog post, a docs page or a policy renders its MDX on Kumo. The look is in
 * kumo-site.css (.ks-article); these only change what the elements are.
 */
import type { ComponentProps, ReactNode } from "react"
import Image from "next/image"
import {
  InfoIcon,
  LinkSimpleIcon,
  WarningCircleIcon
} from "@phosphor-icons/react/ssr"
import type { MdxComponents } from "@/components/docs/mdx"
import { Link } from "@/i18n/routing"
import { kumoHref } from "../kumo-href"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./article-tabs"

/** Props the shared MDX pipeline adds to code blocks, which aren't HTML. */
type PreProps = ComponentProps<"pre"> & {
  __src__?: string
  __style__?: string
  __withMeta__?: boolean
  __rawString__?: string
  __bunCommand__?: string
  __npmCommand__?: string
  __yarnCommand__?: string
  __pnpmCommand__?: string
}

/** The content's own components also take a className, for the older design. */
type ContentProps = { children?: ReactNode; className?: string }

/**
 * The components for an article. Links to apps, the catalogue, posts and
 * docs open their Kumo pages; `apps` turns an App Store id into an app's
 * name. The content's own components (<Alert>, <Steps>, <Tabs> and
 * <Accordion>) get Kumo's look.
 */
export const articleMdxComponents = (
  apps: { id?: number; display_name: string }[],
  /** Blog posts repeat their title as a heading, which the page already shows. */
  { dropTitle = false } = {}
): MdxComponents => ({
  ...(dropTitle && { h1: () => null }),
  a: ({ className, href = "", children, ...props }: ComponentProps<"a">) => {
    // The link each heading starts with, shown on hover.
    if (className?.includes("subheading-anchor")) {
      return (
        <a {...props} href={href} className="ks-article-anchor">
          <LinkSimpleIcon size={16} aria-hidden="true" />
        </a>
      )
    }
    const kumo = kumoHref(href, apps)
    if (kumo) {
      return (
        <Link {...props} href={kumo}>
          {children}
        </Link>
      )
    }
    const external = /^(https?:)?\/\/|^mailto:/.test(href)
    return (
      <a
        {...props}
        href={href}
        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
      >
        {children}
      </a>
    )
  },
  img: ({ src, alt, width, height }: ComponentProps<"img">) =>
    typeof src === "string" ? (
      <Image
        src={src}
        alt={alt ?? ""}
        // The browser keeps the picture's own shape (height: auto in the CSS);
        // these only reserve space until it loads.
        width={Number(width) || 1600}
        height={Number(height) || 900}
        sizes="(min-width: 1024px) 736px, 100vw"
      />
    ) : null,
  table: (props: ComponentProps<"table">) => (
    <div className="ks-article-table">
      <table {...props} />
    </div>
  ),
  pre: ({
    __src__: _src,
    __style__: _style,
    __withMeta__: _withMeta,
    __rawString__: _rawString,
    __bunCommand__: _bun,
    __npmCommand__: _npm,
    __yarnCommand__: _yarn,
    __pnpmCommand__: _pnpm,
    ...props
  }: PreProps) => <pre {...props} />,

  // A note: information, or a warning ("warning", "destructive")
  Alert: ({ children, variant }: ContentProps & { variant?: string }) => {
    const tone =
      variant === "destructive"
        ? "danger"
        : variant === "warning"
          ? "warning"
          : "info"
    const Icon = tone === "info" ? InfoIcon : WarningCircleIcon
    return (
      <div role="note" className="ks-article-note" data-tone={tone}>
        <Icon size={18} aria-hidden="true" />
        <div className="grid gap-1">{children}</div>
      </div>
    )
  },
  AlertTitle: ({ children }: ContentProps) => (
    <div className="font-semibold">{children}</div>
  ),
  AlertDescription: ({ children }: ContentProps) => <div>{children}</div>,

  // Numbered steps; each <Step> is a step's heading
  Steps: ({ children }: ContentProps) => (
    <div className="ks-article-steps">{children}</div>
  ),
  Step: ({ children }: ContentProps) => (
    <p className="ks-article-step">{children}</p>
  ),

  // Questions that open, one <details> each
  Accordion: ({ children }: ContentProps) => <div>{children}</div>,
  AccordionItem: ({ children }: ContentProps) => (
    <details className="ks-article-q">{children}</details>
  ),
  AccordionTrigger: ({ children }: ContentProps) => (
    <summary>{children}</summary>
  ),
  AccordionContent: ({ children }: ContentProps) => <div>{children}</div>,

  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent
})
