"use client"

import {
  createContext,
  Fragment,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode
} from "react"
import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import {
  Breadcrumbs,
  Button,
  cn,
  DropdownMenu,
  LinkButton,
  Sidebar,
  useSidebar
} from "@cloudflare/kumo"
import {
  ArrowUpRightIcon,
  CaretLeftIcon,
  DesktopIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SunIcon,
  UserCircleIcon,
  WrenchIcon
} from "@phosphor-icons/react"
import { createPortal } from "react-dom"
import { Icons } from "@/components/shared/icons"
import { ROUTES } from "@/constants/routes"
import { useAuth } from "@/providers/auth-provider"
import { isSection, useDashboardNav, type NavLink } from "./dashboard-nav"
import { NotificationsMenu } from "./dashboard/notifications-menu"
import { kumoRoutes } from "./kumo-routes"
import { QuickSearchProvider, useQuickSearch } from "./quick-search"
import {
  useSearchGroups,
  useSiteSearch,
  type AccountSearchData
} from "./search-groups"
import { usePublicPathname } from "./use-public-pathname"

export interface AppShellUser {
  name: string
  email: string
  /** Shows the way to the admin area. */
  canOpenAdmin: boolean
}

const RailContext = createContext<HTMLElement | null>(null)
const BarContext = createContext<HTMLElement | null>(null)

/** Hides an in-page fallback once the right-hand column is docked. */
export const RAIL_FALLBACK = "@min-[91rem]/shell:hidden"

/**
 * Puts its children in the shell's right-hand column, which docks to the edge
 * of the window once there is room for it (so sooner with the sidebar
 * collapsed). Pair it with a fallback in the page marked `RAIL_FALLBACK`, which
 * hides at the same point.
 */
export function ShellRail({ children }: { children: ReactNode }) {
  const rail = useContext(RailContext)
  return rail ? createPortal(children, rail) : null
}

/**
 * Puts its children in the band under the shell's top bar: tabs at the start,
 * the page's main actions at the end.
 */
export function ShellBar({ children }: { children: ReactNode }) {
  const bar = useContext(BarContext)
  return bar ? createPortal(children, bar) : null
}

interface AppShellProps {
  user: AppShellUser
  /**
   * Current page name, shown as the last breadcrumb. Omit on the home page.
   * Without it the shell shows no breadcrumbs, so a page can leave it out
   * until the names in its trail have loaded.
   */
  title?: string
  /** Pages between the home crumb and `title`, e.g. the App Store above an app. */
  parents?: { label: string; href: string }[]
  /**
   * Content column, matching Cloudflare's dashboard: `narrow` (1000px, as on
   * the account home) or `wide` (1400px, as on catalogue and list pages).
   */
  width?: "narrow" | "wide"
  /** The account's Appboxes and apps, for the quick search. */
  search: Omit<AccountSearchData, "isAdmin">
  /** Shows the notifications menu, which asks the API for the user's own. */
  showNotifications: boolean
  onSignOut?: () => void
  children: React.ReactNode
}

const SIDEBAR_KEY = "kumo-sidebar-open"
const SIDEBAR_EVENT = "kumo-sidebar-change"

function subscribeToSidebar(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener(SIDEBAR_EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(SIDEBAR_EVENT, callback)
  }
}

function readSidebarOpen() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) !== "false"
  } catch {
    return true
  }
}

/** Sidebar open state, remembered across visits. Open until the user minimises it. */
function useSidebarOpen() {
  const open = useSyncExternalStore(
    subscribeToSidebar,
    readSidebarOpen,
    () => true
  )
  const setOpen = (next: boolean) => {
    try {
      localStorage.setItem(SIDEBAR_KEY, String(next))
    } catch {
      // Private mode or blocked storage: the choice just lasts for this page.
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT))
  }
  return [open, setOpen] as const
}

/** Below this width Kumo shows the sidebar as an off-canvas sheet. */
const MOBILE_BREAKPOINT = 768
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribeToMobile(callback: () => void) {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener("change", callback)
  return () => query.removeEventListener("change", callback)
}

function useIsMobile() {
  return useSyncExternalStore(
    subscribeToMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  )
}

function Brand() {
  const { state } = useSidebar()

  if (state === "collapsed") {
    return (
      <Icons.emblem
        aria-label="Appbox"
        className="size-8 shrink-0 p-[3px] text-kumo-default"
      />
    )
  }

  return <Icons.sitename className="ms-1 h-5 w-auto text-kumo-default" />
}

/** Sidebar entry point to the ⌘K palette: a field when open, an icon when collapsed. */
function SidebarSearch() {
  const t = useTranslations("kumo.shell")
  const openSearch = useQuickSearch()
  const { state } = useSidebar()

  if (state === "collapsed") {
    // MenuButton renders a list item, so it needs a Menu around it.
    return (
      <Sidebar.Menu>
        <Sidebar.MenuButton icon={MagnifyingGlassIcon} onClick={openSearch}>
          {t("quickSearch")}
        </Sidebar.MenuButton>
      </Sidebar.Menu>
    )
  }

  return (
    <button
      type="button"
      onClick={openSearch}
      className="kumo-search-surface flex h-8.5 w-full cursor-pointer items-center gap-2 rounded-lg bg-kumo-base px-2.5 text-left text-kumo-placeholder ring ring-kumo-line outline-none focus-visible:ring-2 focus-visible:ring-kumo-brand"
    >
      <MagnifyingGlassIcon size={16} className="shrink-0 text-kumo-subtle" />
      <span className="min-w-0 flex-1 truncate">{t("quickSearch")}</span>
      <kbd aria-hidden="true" className="font-sans text-xs text-kumo-subtle">
        ⌘K
      </kbd>
    </button>
  )
}

/** Kumo's sidebar toggle, with its accessible name translated. */
function SidebarToggle() {
  const t = useTranslations("kumo.shell")
  const { open } = useSidebar()
  return (
    <Sidebar.Trigger
      aria-label={open ? t("collapseSidebar") : t("expandSidebar")}
    />
  )
}

/** The sidebar is an off-canvas sheet on small screens, so it needs a top bar toggle. */
function MobileSidebarTrigger() {
  const { isMobile } = useSidebar()
  return isMobile ? <SidebarToggle /> : null
}

/**
 * Where the page sits: a link for each page above it, then its title. A phone
 * has no room for them all, so there it is a way back and the title. Kumo's own
 * phone version keeps the parent's name, which still squeezes the title.
 */
function Trail({
  title,
  parents
}: {
  title: string
  parents: { label: string; href: string }[]
}) {
  const above = [{ label: "Appbox", href: kumoRoutes.home }, ...parents]
  const back = above[above.length - 1]
  return (
    <>
      <Breadcrumbs size="sm" className="mr-0 sm:hidden">
        <LinkButton
          href={back.href}
          variant="ghost"
          shape="square"
          aria-label={back.label}
          icon={<CaretLeftIcon className="rtl:rotate-180" />}
          // The breadcrumbs cut off anything outside them, such as a focus ring.
          className="focus-visible:ring-inset"
        />
        <Breadcrumbs.Current>{title}</Breadcrumbs.Current>
      </Breadcrumbs>
      <Breadcrumbs size="sm" className="hidden sm:flex">
        {above.map((page) => (
          <Fragment key={page.href}>
            <Breadcrumbs.Link href={page.href}>{page.label}</Breadcrumbs.Link>
            <Breadcrumbs.Separator />
          </Fragment>
        ))}
        <Breadcrumbs.Current>{title}</Breadcrumbs.Current>
      </Breadcrumbs>
    </>
  )
}

const THEMES = [
  { value: "light", icon: SunIcon },
  { value: "dark", icon: MoonIcon },
  { value: "system", icon: DesktopIcon }
] as const

/** Light, dark or the device's own setting. The button shows the look in use. */
export function ThemeToggle() {
  const t = useTranslations("site.themes")
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        render={
          <Button variant="ghost" shape="square" aria-label={t("theme")}>
            {/* Chosen in CSS, since the server doesn't know the theme */}
            <SunIcon className="in-data-[mode=dark]:hidden" />
            <MoonIcon className="hidden in-data-[mode=dark]:block" />
          </Button>
        }
      />
      <DropdownMenu.Content align="end">
        <DropdownMenu.RadioGroup value={theme} onValueChange={setTheme}>
          {THEMES.map(({ value, icon }) => (
            <DropdownMenu.RadioItem
              key={value}
              value={value}
              icon={icon}
              closeOnClick
            >
              {t(value)}
              <DropdownMenu.RadioItemIndicator className="ms-auto" />
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}

function UserMenu({
  user,
  onSignOut
}: {
  user: AppShellUser
  onSignOut?: () => void
}) {
  const t = useTranslations("dashboard.header")
  const initial = user.name.charAt(0).toUpperCase() || "?"

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        render={
          <Button variant="secondary" shape="circle" aria-label={t("profile")}>
            {initial}
          </Button>
        }
      />
      <DropdownMenu.Content>
        <div className="grid gap-0.5 px-2 py-1.5">
          <span className="truncate font-medium">{user.name}</span>
          <span className="truncate text-kumo-subtle">{user.email}</span>
        </div>
        <DropdownMenu.Separator />
        <DropdownMenu.LinkItem href={kumoRoutes.profile} icon={UserCircleIcon}>
          {t("profile")}
        </DropdownMenu.LinkItem>
        <DropdownMenu.LinkItem
          href={kumoRoutes.twoFactor}
          icon={ShieldCheckIcon}
        >
          {t("security")}
        </DropdownMenu.LinkItem>
        {user.canOpenAdmin && (
          <DropdownMenu.LinkItem
            href={ROUTES.DASHBOARD_ADMIN}
            icon={WrenchIcon}
          >
            {t("admin")}
          </DropdownMenu.LinkItem>
        )}
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          icon={SignOutIcon}
          variant="danger"
          onClick={onSignOut}
        >
          {t("sign_out")}
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  )
}

export function AppShell({
  user,
  title,
  parents = [],
  width = "wide",
  search,
  showNotifications,
  onSignOut,
  children
}: AppShellProps) {
  const tShell = useTranslations("kumo.shell")
  const pathname = usePublicPathname()
  const { isAdmin } = useAuth()
  const groups = useDashboardNav(isAdmin)
  const searchGroups = useSearchGroups(useSiteSearch(), { ...search, isAdmin })

  const isActive = (link: NavLink) =>
    pathname === link.href || pathname.startsWith(`${link.href}/`)

  // The remembered state is for the desktop rail only. On small screens the
  // sidebar is a sheet that should start closed on every page.
  const isMobile = useIsMobile()
  const [desktopOpen, setDesktopOpen] = useSidebarOpen()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [rail, setRail] = useState<HTMLElement | null>(null)
  const [bar, setBar] = useState<HTMLElement | null>(null)

  return (
    <QuickSearchProvider
      groups={searchGroups}
      placeholder={tShell("searchPlaceholder")}
    >
      {/*
        As on Cloudflare's dashboard: the sidebar sits on the page canvas, and
        when minimised it expands over the page while hovered or focused
        (`peekable`) instead of opening a flyout per icon.
      */}
      <Sidebar.Provider
        open={isMobile ? mobileOpen : desktopOpen}
        onOpenChange={isMobile ? setMobileOpen : setDesktopOpen}
        mobileBreakpoint={MOBILE_BREAKPOINT}
        peekable
        className="h-svh overflow-clip [--sidebar-bg:var(--color-kumo-canvas)]"
      >
        {/* Only the small-screen sheet is named; Kumo's own name for it is
            English. */}
        <Sidebar aria-label={isMobile ? tShell("navigation") : undefined}>
          <Sidebar.Header>
            <Brand />
          </Sidebar.Header>
          <Sidebar.Content>
            <div className="pb-2">
              <SidebarSearch />
            </div>
            {groups.map((group, index) => (
              <Sidebar.Group key={group.label ?? index}>
                {group.label && (
                  <Sidebar.GroupLabel>{group.label}</Sidebar.GroupLabel>
                )}
                <Sidebar.Menu>
                  {group.items.map((item) =>
                    isSection(item) ? (
                      <Sidebar.MenuItem key={item.label}>
                        <Sidebar.Collapsible
                          defaultOpen={item.children.some(isActive)}
                        >
                          <Sidebar.CollapsibleTrigger
                            render={
                              <Sidebar.MenuButton icon={item.icon}>
                                {item.label}
                                <Sidebar.MenuChevron />
                              </Sidebar.MenuButton>
                            }
                          />
                          <Sidebar.CollapsibleContent>
                            <Sidebar.MenuSub>
                              {item.children.map((child) => (
                                <Sidebar.MenuSubButton
                                  key={child.href}
                                  href={child.href}
                                  active={isActive(child)}
                                >
                                  {child.label}
                                </Sidebar.MenuSubButton>
                              ))}
                            </Sidebar.MenuSub>
                          </Sidebar.CollapsibleContent>
                        </Sidebar.Collapsible>
                      </Sidebar.MenuItem>
                    ) : (
                      <Sidebar.MenuButton
                        key={item.href}
                        icon={item.icon}
                        href={item.href}
                        target={item.external ? "_blank" : undefined}
                        active={isActive(item)}
                      >
                        {item.label}
                        {item.external && (
                          <ArrowUpRightIcon
                            aria-hidden="true"
                            size={14}
                            className="ms-auto shrink-0 text-kumo-subtle"
                          />
                        )}
                      </Sidebar.MenuButton>
                    )
                  )}
                </Sidebar.Menu>
              </Sidebar.Group>
            ))}
          </Sidebar.Content>
          <Sidebar.Footer>
            <SidebarToggle />
          </Sidebar.Footer>
        </Sidebar>

        <div className="kumo-app flex h-svh min-w-0 flex-1 flex-col">
          <header className="flex h-[58px] shrink-0 items-center gap-2 border-b border-kumo-line px-3">
            <MobileSidebarTrigger />
            <div className="min-w-0 flex-1">
              {title && <Trail title={title} parents={parents} />}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <ThemeToggle />
              {showNotifications && <NotificationsMenu />}
              <UserMenu user={user} onSignOut={onSignOut} />
            </div>
          </header>

          {/* A band for a page's tabs and main actions, as on Cloudflare's
                detail pages. Pages fill it through <ShellBar>; it takes no
                room while empty. */}
          <div
            ref={setBar}
            className="hidden min-h-13 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-kumo-line px-4 py-2 not-empty:flex sm:px-5"
          />

          <div className="@container/shell flex min-h-0 flex-1">
            {/* The bottom padding here and on the right-hand column lets both
                  scroll clear of the cookie button (consent-banner.css). */}
            <main className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pt-6 pb-16 sm:px-8 sm:pt-8">
              {/* Padding sits outside the column so its max width is the content width. */}
              <div
                className={cn(
                  "mx-auto w-full",
                  width === "narrow" ? "max-w-[1000px]" : "max-w-[1400px]"
                )}
              >
                <BarContext.Provider value={bar}>
                  <RailContext.Provider value={rail}>
                    {children}
                  </RailContext.Provider>
                </BarContext.Provider>
              </div>
            </main>
            {/* Right-hand column, as on Cloudflare's list pages. Pages fill
                  it through <ShellRail>. It takes no room while empty, or
                  until the area beside the sidebar is wide enough (91rem)
                  that docking it does not squeeze the page. */}
            <aside
              ref={setRail}
              className="hidden w-80 shrink-0 overflow-y-auto border-s border-kumo-line pb-16 @min-[91rem]/shell:not-empty:block"
            />
          </div>
        </div>
      </Sidebar.Provider>
    </QuickSearchProvider>
  )
}
