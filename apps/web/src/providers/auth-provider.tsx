"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  type ReactNode
} from "react"
import { toast } from "sonner"
import { endSession, startWebSession } from "@/api/account/web-session"
import { useRouter } from "@/i18n/routing"
import { isAdminRole } from "@/lib/auth/roles"
import type { Cylo, SessionData, User } from "@/lib/auth/session"

interface AuthContextValue {
  user: User
  cylos: Cylo[]
  isAdmin: boolean
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return ctx
}

export function useOptionalAuth() {
  return useContext(AuthContext)
}

interface AuthProviderProps extends SessionData {
  children: ReactNode
}

export function AuthProvider({
  children,
  user,
  cylos,
  needsWebSession
}: AuthProviderProps) {
  const router = useRouter()

  // Signed in before the website had its own session cookie, so swap the old
  // one for it. If this fails, the next page load tries again.
  useEffect(() => {
    if (needsWebSession) startWebSession().catch(console.error)
  }, [needsWebSession])

  const logout = useCallback(async () => {
    try {
      // A network error is the usual reason to fail, so try once more.
      await endSession().catch(endSession)
    } catch {
      // The session cookies are HttpOnly, so only the servers can clear them.
      // Leaving the page would look like a logout while the session stays
      // live in this browser.
      toast.error("Couldn't log you out. Check your connection and try again.")
      return
    }
    router.replace("/login")
  }, [router])

  const value: AuthContextValue = {
    user,
    cylos,
    isAdmin: isAdminRole(user.roles),
    logout
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
