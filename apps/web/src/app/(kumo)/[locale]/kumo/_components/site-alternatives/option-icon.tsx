import { cn } from "@cloudflare/kumo"
import { AppIcon } from "../ui/app-icon"

/** Appbox's own mark, for Appbox itself on the hosting platform pages. */
export function AppboxMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "ks-alt-mark size-5 shrink-0 rounded-md ring ring-kumo-hairline",
        className
      )}
    />
  )
}

/**
 * An option's icon: the app's, Appbox's mark, or the first letter of another
 * service's name. Decorative: the name is always shown beside it.
 */
export function OptionIcon({
  name,
  icon,
  appbox,
  className
}: {
  name: string
  icon: string
  appbox: boolean
  className?: string
}) {
  return appbox ? (
    <AppboxMark className={className} />
  ) : (
    <AppIcon icon={icon} name={name} className={className} />
  )
}
