import type { ReactNode } from "react"
import type { Metadata } from "next"
import { Icons } from "@/components/shared/icons"
import { Link } from "@/i18n/routing"
import { ThemeToggle } from "../_components/app-shell"

export const metadata: Metadata = {
  robots: { index: false, follow: false }
}

/**
 * The pages an app sends people to when it asks to connect to their account:
 * nothing but the question, or what went wrong.
 *
 * Deliberately not in proxy.ts protectedPatterns: the session cookie is
 * SameSite=Strict, so it isn't sent on the redirect from the app's site. The
 * approval page checks the session itself, with a same-site request.
 */
export default function KumoOAuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Appbox" className="rounded-md">
          <Icons.sitename className="h-6 w-auto text-kumo-default" />
        </Link>
        {/* No language menu: it navigates without the query string, which
            would lose the request. */}
        <ThemeToggle />
      </header>
      <main className="flex flex-1 justify-center px-4 pt-4 sm:pt-8">
        {/* An app's name, address and error text can be one long word. */}
        <div className="grid w-full max-w-xl grid-cols-1 content-start gap-6 pb-16 wrap-anywhere">
          {children}
        </div>
      </main>
    </div>
  )
}
