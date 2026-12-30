import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { isAdminRole } from "@/lib/auth/roles"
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
  const token = (await cookies()).get("authorization_token")?.value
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
