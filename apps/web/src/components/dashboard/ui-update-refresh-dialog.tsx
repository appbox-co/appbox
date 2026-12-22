"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { useUiUpdatePrompt } from "@/hooks/use-ui-update-prompt"

export function UiUpdateRefreshDialog() {
  const t = useTranslations("dashboard.notifications")
  const { open, setOpen } = useUiUpdatePrompt()

  const handleRefreshNow = useCallback(() => {
    window.location.reload()
  }, [])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("ui_update_title")}</DialogTitle>
          <DialogDescription>{t("ui_update_description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("refresh_later")}
          </Button>
          <Button variant="primary" onClick={handleRefreshNow}>
            {t("refresh_now")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
