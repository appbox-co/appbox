"use client"

import { forwardRef, type ComponentPropsWithoutRef } from "react"
import { Link, usePathname } from "@/i18n/routing"

type PageLinkProps = Omit<
  ComponentPropsWithoutRef<typeof Link>,
  "href" | "onNavigate"
> & { href: string }

/**
 * Spread into a Kumo LinkButton that leads from a public page to the dashboard.
 * Preloading it while signed out requests /login, and the site's firewall
 * refuses that page after about 20 requests a minute from one address.
 * LinkButton passes `prefetch` on to our link, but its type leaves it out.
 * For client components only: spread in a server component, it does nothing.
 */
export const NO_PREFETCH = { prefetch: false }

/**
 * A link that also works when it leads to a place on the page you are on, such
 * as /#plans-section on the home page. Next.js doesn't scroll there when the
 * address already ends in that hash, and on a page that was opened with a hash
 * it adds the new one after it.
 */
export const PageLink = forwardRef<HTMLAnchorElement, PageLinkProps>(
  function PageLink({ href, ...rest }, ref) {
    const pathname = usePathname()
    const [path, id] = href.split("#")

    return (
      <Link
        ref={ref}
        href={href}
        onNavigate={(event) => {
          const target = id && path === pathname && document.getElementById(id)
          if (!target) return
          event.preventDefault()
          if (window.location.hash !== `#${id}`) {
            window.history.pushState(null, "", `#${id}`)
          }
          target.scrollIntoView()
        }}
        {...rest}
      />
    )
  }
)
