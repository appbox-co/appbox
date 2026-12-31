"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Banner, Button, Dialog, Input, Label } from "@cloudflare/kumo"
import { WarningCircleIcon } from "@phosphor-icons/react"
import { postReauth } from "@/api/account/reauth"
import { CODE_LENGTH, CodeInput } from "../ui/code-input"

interface RecentAuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Runs once the sign-in is accepted; the dialog closes when it settles. */
  onVerified: (usedRecoveryCode: boolean) => void | Promise<void>
  description?: string
  idPrefix?: string
}

/**
 * Asks for the password again (and a two-factor code, if the account uses
 * one) before a sensitive change. The steps and what is sent are the older
 * design's recent-auth-dialog.tsx; a complete code is sent without a click.
 */
export function RecentAuthDialog({
  open,
  onOpenChange,
  onVerified,
  description,
  idPrefix = "recent-auth"
}: RecentAuthDialogProps) {
  const t = useTranslations("account.apiKeys")
  const tCommon = useTranslations("kumo.common")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [useRecovery, setUseRecovery] = useState(false)
  const [twoFactorToken, setTwoFactorToken] = useState("")
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState("")
  const submissionIdRef = useRef(0)
  // Some password managers fill in the code and then submit the form as well.
  const busyRef = useRef(false)

  function reset() {
    submissionIdRef.current += 1
    busyRef.current = false
    setPassword("")
    setCode("")
    setUseRecovery(false)
    setTwoFactorToken("")
    setIsPending(false)
    setError("")
  }

  function isCurrentSubmission(submissionId: number) {
    return submissionId === submissionIdRef.current
  }

  function close() {
    reset()
    onOpenChange(false)
  }

  async function submitReauth(code: string) {
    if (busyRef.current) return
    busyRef.current = true
    const submissionId = submissionIdRef.current + 1
    submissionIdRef.current = submissionId
    setIsPending(true)
    setError("")

    try {
      const result = await postReauth(
        twoFactorToken
          ? {
              code: code.trim(),
              two_factor_token: twoFactorToken,
              use_recovery: useRecovery
            }
          : { password }
      )
      if (!isCurrentSubmission(submissionId)) return

      if (!result.ok) {
        setError(
          typeof result.error === "string" ? result.error : t("reauthFailed")
        )
        setCode("")
        return
      }

      if (result.two_factor_required) {
        setTwoFactorToken(result.two_factor_token ?? "")
        setCode("")
        return
      }

      await onVerified(useRecovery)
      if (!isCurrentSubmission(submissionId)) return

      reset()
      onOpenChange(false)
    } catch {
      if (!isCurrentSubmission(submissionId)) return
      setError(t("reauthFailed"))
      setCode("")
    } finally {
      if (isCurrentSubmission(submissionId)) {
        busyRef.current = false
        setIsPending(false)
      }
    }
  }

  function changeCode(value: string) {
    setCode(value)
    // A complete code is sent straight away, as on the sign-in page.
    if (value.length === CODE_LENGTH[useRecovery ? "recovery" : "totp"]) {
      void submitReauth(value)
    }
  }

  const codeLabel = useRecovery ? t("recoveryCode") : t("twoFactorCode")

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) reset()
        onOpenChange(nextOpen)
      }}
    >
      <Dialog className="px-6 py-5">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void submitReauth(code)
          }}
          className="grid grid-cols-1 gap-5"
        >
          <div className="grid gap-1.5">
            <Dialog.Title className="text-lg font-semibold">
              {t("reauthTitle")}
            </Dialog.Title>
            <Dialog.Description className="text-kumo-subtle">
              {twoFactorToken
                ? t("reauthTwoFactorDescription")
                : (description ?? t("reauthDescription"))}
            </Dialog.Description>
          </div>

          {twoFactorToken ? (
            <div className="grid justify-items-start gap-2">
              <Label htmlFor={`${idPrefix}-code`}>{codeLabel}</Label>
              <CodeInput
                key={useRecovery ? "recovery" : "totp"}
                kind={useRecovery ? "recovery" : "totp"}
                id={`${idPrefix}-code`}
                label={codeLabel}
                value={code}
                onChange={changeCode}
                disabled={isPending}
                required
                autoFocus
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="-ms-2"
                onClick={() => {
                  setUseRecovery((current) => !current)
                  setCode("")
                }}
              >
                {useRecovery ? t("useAuthenticator") : t("useRecoveryCode")}
              </Button>
            </div>
          ) : (
            <Input
              id={`${idPrefix}-password`}
              type="password"
              label={t("password")}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              autoFocus
            />
          )}

          {error && (
            <Banner
              variant="error"
              icon={<WarningCircleIcon weight="fill" />}
              description={error}
            />
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>
              {tCommon("cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isPending}
              loading={isPending}
            >
              {twoFactorToken ? t("verify") : t("reauthSubmit")}
            </Button>
          </div>
        </form>
      </Dialog>
    </Dialog.Root>
  )
}
