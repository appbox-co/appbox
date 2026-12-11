/*
 * How a post's MDX renders on the Kumo blog. The look is in kumo-site.css
 * (.ks-blog-prose); these only change what the elements are.
 */
import type { ComponentProps } from "react"
import Image from "next/image"
import { LinkSimpleIcon } from "@phosphor-icons/react/ssr"
import type { MdxComponents } from "@/components/docs/mdx"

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

export const blogMdxComponents: MdxComponents = {
  // The page shows the title above the text, so its copy in the text goes.
  h1: () => null,
  a: ({ className, href = "", children, ...props }: ComponentProps<"a">) => {
    // The link each heading starts with, shown on hover.
    if (className?.includes("subheading-anchor")) {
      return (
        <a {...props} href={href} className="ks-blog-anchor">
          <LinkSimpleIcon size={16} aria-hidden="true" />
        </a>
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
    <div className="ks-blog-table">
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
  }: PreProps) => <pre {...props} />
}
