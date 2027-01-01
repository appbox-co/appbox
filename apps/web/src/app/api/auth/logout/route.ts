import { NextRequest, NextResponse } from "next/server"
import { isSameOriginRequest } from "@/lib/auth/same-origin"
import {
  clearWideSession,
  sessionToken,
  setWebSession
} from "@/lib/auth/session-cookie"

export const dynamic = "force-dynamic"

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://api.appbox.co/v1"

export async function POST(request: NextRequest) {
  const incomingToken = sessionToken(request.cookies)
  const localOnly = request.nextUrl.searchParams.get("local") === "1"

  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    if (incomingToken && !localOnly) {
      await fetch(`${API_BASE_URL}/users/signout`, {
        method: "DELETE",
        headers: {
          Cookie: `authorization_token=${incomingToken}`,
          Accept: "application/json",
          "User-Agent": "Appbox-Web/2.0"
        }
      }).catch(() => {})
    }
  } catch {
    // Best-effort backend signout; cookie clearing below is what matters.
  }

  const res = NextResponse.json({ success: true })
  setWebSession(res.headers, "", 0)
  clearWideSession(res.headers, request)
  return res
}
