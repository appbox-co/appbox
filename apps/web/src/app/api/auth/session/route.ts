import { cookies } from "next/headers"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { isAdminRole } from "@/lib/auth/roles"
import { isSameOriginRequest } from "@/lib/auth/same-origin"
import {
  clearWideSession,
  sessionToken,
  setWebSession
} from "@/lib/auth/session-cookie"
import { fetchTokenUser } from "@/lib/auth/validate-token"

export interface VisitorSession {
  id: number
  isAdmin: boolean
}

/**
 * Who is signed in, or null, for the public pages. They are cached for everyone
 * and the session cookie is HttpOnly, so the browser has to ask.
 */
export async function GET() {
  const token = sessionToken(await cookies())
  try {
    const user = token ? await fetchTokenUser(token) : null
    const session: VisitorSession | null = user && {
      id: user.id,
      isAdmin: isAdminRole(user.roles)
    }
    return NextResponse.json(session, {
      headers: { "Cache-Control": "no-store" }
    })
  } catch (error) {
    console.error("The visitor's session couldn't be checked:", error)
    return NextResponse.json(null, { status: 503 })
  }
}

// What the API's `users/session/web` answers. The token is a JWT.
const webSessionSchema = z.object({
  token: z.string().regex(/^[\w-]+\.[\w-]+\.[\w-]+$/),
  expires_in: z.number().int().positive()
})

/**
 * Keeps the session the browser got from the API for the website's own server
 * (@/api/account/web-session). The token isn't checked here: a wrong one only
 * means that nobody is signed in.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const session = webSessionSchema.safeParse(
    await request.json().catch(() => null)
  )
  if (!session.success) {
    return NextResponse.json({ error: "Invalid session" }, { status: 400 })
  }

  const res = NextResponse.json({ success: true })
  setWebSession(res.headers, session.data.token, session.data.expires_in)
  clearWideSession(res.headers, request)
  return res
}
