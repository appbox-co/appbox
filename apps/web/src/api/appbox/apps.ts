// Server-side function to fetch all apps
import type { App } from "./hooks/use-apps"
import { publicRead } from "./public-read"

// The API the rest of the app uses, so staging reads its own catalogue.
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://api.appbox.co/v1"

export async function getApps(all: boolean = false): Promise<App[]> {
  try {
    const response = await publicRead(
      `${API_BASE_URL}/apps/public/all${all ? "" : "/1"}`,
      {
        headers: {
          "User-Agent": "Appbox-Web/2.0",
          Accept: "application/json"
        },
        next: { revalidate: 3600 }
      }
    )

    if (!response.ok) {
      throw new Error("Failed to fetch apps")
    }

    return response.json()
  } catch (error) {
    console.error("Error fetching apps:", error)
    return []
  }
}
