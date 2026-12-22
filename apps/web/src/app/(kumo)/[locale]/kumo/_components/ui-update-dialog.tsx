"use client"

import { useTranslations } from "next-intl"
import { useUiUpdatePrompt } from "@/hooks/use-ui-update-prompt"
import { ActionDialog } from "./ui/actions-dialog"

/**
 * Offers a reload when we announce a new version of the site, so nobody stays
 * on an old one.
 */
export function UiUpdateDialog() {
  const t = useTranslations("dashboard.notifications")
  const { open, setOpen } = useUiUpdatePrompt()

  return (
    <ActionDialog
      open={open}
      onOpenChange={setOpen}
      title={t("ui_update_title")}
      description={t("ui_update_description")}
      cancelLabel={t("refresh_later")}
      onCancel={() => setOpen(false)}
      confirmLabel={t("refresh_now")}
      onConfirm={() => window.location.reload()}
    />
  )
}
