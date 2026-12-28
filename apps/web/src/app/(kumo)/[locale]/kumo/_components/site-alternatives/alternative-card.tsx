"use client"

import { useTranslations } from "next-intl"
import { LayerCard } from "@cloudflare/kumo"
import { Link } from "@/i18n/routing"
import { kumoRoutes } from "../kumo-routes"
import { AppIcon } from "../ui/app-icon"
import { useDayFormat } from "../ui/short-date"
import type { ListedAlternative } from "./alternatives-data"
import { AppboxMark } from "./option-icon"

const ICONS_SHOWN = 3

/** An alternatives page in a list: the service, its summary and the apps it compares. */
export function AlternativeCard({ page }: { page: ListedAlternative }) {
  const t = useTranslations("kumo.alternatives")
  const formatDay = useDayFormat()
  const names = page.apps.map((app) => app.name)
  return (
    <LayerCard className="h-full">
      <LayerCard.Primary className="flex-1 gap-2.5 px-4 pt-4 pb-3.5 hover:bg-kumo-tint has-focus-visible:ring-2 has-focus-visible:ring-kumo-brand">
        <h3 className="text-base font-medium">
          <Link
            href={kumoRoutes.alternative(page.slug)}
            className="text-kumo-default no-underline outline-none after:absolute after:inset-0"
          >
            {t("serviceTitle", { name: page.name })}
          </Link>
        </h3>
        <p className="line-clamp-2 text-kumo-subtle">{page.summary}</p>
        <div className="mt-auto flex min-w-0 items-center gap-2.5 pt-1">
          <span className="flex shrink-0 gap-1">
            {page.platform ? (
              <AppboxMark className="size-7" />
            ) : (
              page.apps
                .slice(0, ICONS_SHOWN)
                .map((app) => (
                  <AppIcon
                    key={app.name}
                    icon={app.icon}
                    name={app.name}
                    className="size-7"
                  />
                ))
            )}
          </span>
          <span className="truncate text-sm text-kumo-subtle">
            {page.platform
              ? t("comparedWithAppbox")
              : names.length > 2
                ? t("appsOnAppboxMore", {
                    name: names[0],
                    count: names.length - 1
                  })
                : names.length === 2
                  ? t("appsOnAppboxTwo", { first: names[0], second: names[1] })
                  : t("appsOnAppboxOne", { name: names[0] ?? "" })}
          </span>
        </div>
      </LayerCard.Primary>
      <LayerCard.Secondary className="justify-between gap-3 text-sm *:min-h-6">
        <span className="flex items-center">
          {t("optionCount", { count: page.options })}
        </span>
        <span className="flex items-center">
          {t("updated", { date: formatDay(page.updatedAt) })}
        </span>
      </LayerCard.Secondary>
    </LayerCard>
  )
}
