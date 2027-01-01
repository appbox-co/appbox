import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getApps } from "@/api/appbox/apps"
import { WsEventBridge } from "@/components/shared/ws-event-bridge"
import { REQUESTED_PATH_HEADER, returnTo } from "@/lib/auth/requested-path"
import { getServerSession } from "@/lib/auth/session"
import { AuthProvider } from "@/providers/auth-provider"
import { TanstackQueryProvider } from "@/providers/query-provider"
import { WebSocketProvider } from "@/providers/websocket-provider"
import { SignInUnchecked } from "../_components/auth/sign-in-unchecked"
import { kumoRoutes } from "../_components/kumo-routes"
import { SiteSearchProvider } from "../_components/search-groups"
import { siteSearchData } from "../_components/site/site-search"
import { UiUpdateDialog } from "../_components/ui-update-dialog"

interface KumoAppLayoutProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

/** The signed-in pages, with the session and data providers of the older design's. */
export default async function KumoAppLayout({
  children,
  params
}: KumoAppLayoutProps) {
  const { locale } = await params
  const session = await getServerSession()

  if (session === "unchecked") return <SignInUnchecked />

  if (!session) {
    const requested = (await headers()).get(REQUESTED_PATH_HEADER)
    redirect(`/${locale}${kumoRoutes.signIn}${returnTo(requested)}`)
  }

  // Not awaited: the page is sent first, and the search fills in after it
  const search = getApps(true).then((apps) => siteSearchData(locale, apps))

  return (
    <TanstackQueryProvider>
      <AuthProvider user={session.user} cylos={session.cylos}>
        <WebSocketProvider>
          <WsEventBridge />
          <UiUpdateDialog />
          <SiteSearchProvider search={search}>{children}</SiteSearchProvider>
        </WebSocketProvider>
      </AuthProvider>
    </TanstackQueryProvider>
  )
}
