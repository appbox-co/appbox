// This is a server-side API function
import type { AppDetails } from "./hooks/use-app-details"
import { publicRead } from "./public-read"

// The API the rest of the app uses, so staging reads its own catalogue.
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://api.appbox.co/v1"
const PUBLIC_APP_ENDPOINT = `${API_BASE_URL}/apps/public/app`

function getLookupCandidates(appName: string): string[] {
  let decodedName = appName
  try {
    decodedName = decodeURIComponent(appName)
  } catch {
    // Keep the original value if the route segment is not URI encoded.
  }

  const trimmedName = decodedName.trim()
  const candidates = [trimmedName]

  if (trimmedName.includes("-")) {
    candidates.push(trimmedName.replace(/-/g, " "))
  }

  return [...new Set(candidates.filter(Boolean))]
}

/** A failed lookup, with the API's status, so a 404 can be told from an outage. */
export class AppDetailsError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export async function getAppDetails(appName: string): Promise<AppDetails> {
  const candidates = getLookupCandidates(appName)
  let lastResponse: {
    url: string
    status: number
    statusText: string
    body: string
  } | null = null

  for (const candidate of candidates) {
    const url = `${PUBLIC_APP_ENDPOINT}/${encodeURIComponent(candidate)}`
    const response = await publicRead(url, { next: { revalidate: 3600 } }) // Cache for 1 hour

    if (response.ok) {
      return response.json()
    }

    let body: string
    try {
      body = await response.text()
    } catch {
      body = "Could not read response body"
    }

    lastResponse = {
      url,
      status: response.status,
      statusText: response.statusText,
      body
    }
  }

  if (lastResponse) {
    throw new AppDetailsError(
      `Failed to fetch app details for ${appName}: ${lastResponse.status} ${lastResponse.statusText} - ${lastResponse.body} (${lastResponse.url})`,
      lastResponse.status
    )
  }

  throw new AppDetailsError(
    `Failed to fetch app details for ${appName}: missing app name`
  )
}
