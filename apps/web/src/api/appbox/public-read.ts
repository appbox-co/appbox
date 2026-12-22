/**
 * At most this many public reads at once, over every page the server is
 * rendering. On a cold cache, such as after a deploy, each page reads the app
 * list, every app's details and the alternatives pages. A dozen pages doing
 * that at the same time is more than the API can answer.
 */
const CONCURRENT_READS = 6
/** A read that takes longer is stopped, so a stuck API can't hold up every page. */
const READ_TIMEOUT_MS = 5_000
let running = 0
const waiting: (() => void)[] = []

/** `fetch` for the public catalogue, when fewer than CONCURRENT_READS others are running. */
export async function publicRead(url: string, init: RequestInit) {
  if (running < CONCURRENT_READS) running++
  else await new Promise<void>((resolve) => waiting.push(resolve))
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(READ_TIMEOUT_MS)
    })
  } finally {
    // The next in line takes this one's place; with none, the place is free.
    const next = waiting.shift()
    if (next) next()
    else running--
  }
}
