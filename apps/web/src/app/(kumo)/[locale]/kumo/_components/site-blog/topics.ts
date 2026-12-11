/** Tags whose names don't read well with only the first letter capitalized. */
const TOPIC_NAMES: Record<string, string> = {
  ai: "AI",
  "app-store": "App Store",
  "black-friday": "Black Friday",
  "file-explorer": "File Explorer",
  i18n: "i18n",
  kvm: "KVM",
  "media-server": "Media servers",
  n8n: "n8n",
  openclaw: "OpenClaw",
  php: "PHP",
  "self-hosted": "Self-hosted",
  ssl: "SSL",
  vps: "VPS"
}

/** A post's tag as the blog shows it: "launch-week" is "Launch week". */
export function topicName(tag: string) {
  return (
    TOPIC_NAMES[tag] ??
    tag.charAt(0).toUpperCase() + tag.slice(1).replace(/-/g, " ")
  )
}
