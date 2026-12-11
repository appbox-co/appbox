import path from "node:path"
import type { ComponentProps } from "react"
import Image from "next/image"
import { evaluate } from "@mdx-js/mdx"
import * as runtime from "react/jsx-runtime"
import { CodeBlockWrapper } from "@/components/docs/mdx-components/code-block-wrapper"
import { Callout } from "@/components/marketing/callout"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@/components/ui/accordion"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Link } from "@/i18n/routing"
import { contentDir } from "@/lib/content"
import { mdxOptions } from "@/lib/content/mdx-options"
import { cn } from "@/lib/utils"
import { a } from "./mdx-components/a"
import { blockquote } from "./mdx-components/blockquote"
import { code } from "./mdx-components/code"
import { h1 } from "./mdx-components/h1"
import { h2 } from "./mdx-components/h2"
import { h3 } from "./mdx-components/h3"
import { h4 } from "./mdx-components/h4"
import { h5 } from "./mdx-components/h5"
import { h6 } from "./mdx-components/h6"
import { hr } from "./mdx-components/hr"
import { img } from "./mdx-components/img"
import { li } from "./mdx-components/li"
import { ol } from "./mdx-components/ol"
import { p } from "./mdx-components/p"
import { pre } from "./mdx-components/pre"
import { table } from "./mdx-components/table"
import { td } from "./mdx-components/td"
import { th } from "./mdx-components/th"
import { tr } from "./mdx-components/tr"
import { ul } from "./mdx-components/ul"

const components = {
  Image,
  Alert,
  Callout,
  Accordion,
  AlertTitle,
  AspectRatio,
  AccordionItem,
  AccordionContent,
  AccordionTrigger,
  AlertDescription,

  h1,
  h2,
  h3,
  h4,
  h5,
  h6,
  a,
  p,
  ul,
  ol,
  li,
  hr,
  tr,
  th,
  td,
  img,
  pre,
  code,
  table,
  blockquote,

  CodeBlockWrapper: ({ ...props }) => (
    <CodeBlockWrapper className="rounded-md border" {...props} />
  ),

  Step: ({ className, ...props }: ComponentProps<"h3">) => (
    <h3
      className={cn(
        "font-heading mt-8 scroll-m-20 text-xl font-semibold tracking-tight",
        className
      )}
      {...props}
    />
  ),

  Steps: ({ ...props }) => (
    <div
      className="[&>h3]:step steps mb-12 ml-4 border-l pl-8 [counter-reset:step]"
      {...props}
    />
  ),

  Tabs: ({ className, ...props }: ComponentProps<typeof Tabs>) => (
    <Tabs className={cn("relative mt-6 w-full", className)} {...props} />
  ),

  TabsList: ({ className, ...props }: ComponentProps<typeof TabsList>) => (
    <TabsList
      className={cn(
        "w-full justify-start rounded-none border-b bg-transparent p-0",
        className
      )}
      {...props}
    />
  ),

  TabsTrigger: ({
    className,
    ...props
  }: ComponentProps<typeof TabsTrigger>) => (
    <TabsTrigger
      className={cn(
        "text-muted-foreground data-[state=active]:border-b-primary data-[state=active]:text-foreground relative h-9 rounded-none border-b-2 border-b-transparent bg-transparent px-4 pb-3 pt-2 font-semibold shadow-none transition-none data-[state=active]:shadow-none",
        className
      )}
      {...props}
    />
  ),

  TabsContent: ({
    className,
    ...props
  }: ComponentProps<typeof TabsContent>) => (
    <TabsContent
      className={cn(
        "relative [&_h3.font-heading]:text-base [&_h3.font-heading]:font-semibold",
        className
      )}
      {...props}
    />
  ),

  Link: ({ className, ...props }: ComponentProps<typeof Link>) => (
    <Link
      className={cn("font-medium underline underline-offset-4", className)}
      {...props}
    />
  ),

  LinkedCard: ({ className, ...props }: ComponentProps<typeof Link>) => (
    <Link
      className={cn(
        "bg-card text-card-foreground hover:bg-muted/50 flex w-full flex-col items-center rounded-xl border p-6 shadow-sm transition-colors sm:p-10",
        className
      )}
      {...props}
    />
  )
}

/** What an MDX page renders each element and component with. */
export type MdxComponents = NonNullable<
  ComponentProps<Awaited<ReturnType<typeof evaluate>>["default"]>["components"]
>

interface MdxProps {
  /** MDX source, without frontmatter */
  source: string
  /** Path relative to apps/content, used to resolve code imports */
  sourceFilePath: string
  /**
   * Renders HTML elements with these instead (the Kumo blog has its own). The
   * content's own components, such as <Callout>, stay available.
   */
  components?: MdxComponents
}

// The components the content uses by name (<Callout>, <Steps> and so on), as
// opposed to the HTML elements above them in the map.
const contentComponents = Object.fromEntries(
  Object.entries(components).filter(([name]) => /^[A-Z]/.test(name))
)

// One compiled module per file. An edited file replaces its old module, and a
// failed compile isn't kept, so the next render tries again.
const compiled = new Map<
  string,
  { source: string; mdxModule: ReturnType<typeof evaluate> }
>()

function compile(source: string, sourceFilePath: string) {
  const cached = compiled.get(sourceFilePath)

  if (cached?.source === source) {
    return cached.mdxModule
  }

  const mdxModule = evaluate(
    { value: source, path: path.join(contentDir, sourceFilePath) },
    { ...runtime, ...mdxOptions }
  )

  compiled.set(sourceFilePath, { source, mdxModule })
  mdxModule.catch(() => {
    if (compiled.get(sourceFilePath)?.mdxModule === mdxModule) {
      compiled.delete(sourceFilePath)
    }
  })

  return mdxModule
}

export async function Mdx({
  source,
  sourceFilePath,
  components: own
}: MdxProps) {
  const { default: Content } = await compile(source, sourceFilePath)

  return (
    <div className="mdx">
      <Content
        components={own ? { ...contentComponents, ...own } : components}
      />
    </div>
  )
}
