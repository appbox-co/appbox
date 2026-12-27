"use client"

import { useState, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Badge,
  Banner,
  Button,
  ClipboardText,
  cn,
  Loader
} from "@cloudflare/kumo"
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  InfoIcon,
  ShieldCheckIcon,
  ShieldSlashIcon,
  WarningCircleIcon,
  WarningIcon
} from "@phosphor-icons/react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"
import type {
  RegenerateRecoveryCodesResult,
  TwoFactorSecret,
  TwoFactorStatus,
  TwoFactorVerifyResult
} from "@/api/account/account"
import { isRecentAuthError } from "@/api/account/reauth"
import { ApiError } from "@/api/client"
import { CODE_LENGTH, CodeInput } from "../ui/code-input"
import { Panel } from "../ui/panel"
import { RecentAuthDialog } from "./recent-auth-dialog"
import { AccountHeader, SettingList, SettingRow } from "./setting-list"

export interface TwoFactorViewProps {
  /** Whether the account has two-factor authentication on. */
  enabled: boolean
  /** The detail, once loaded: when it was turned on, codes left, whether it is required. */
  status: TwoFactorStatus | undefined
  /** Starts a setup and answers with the secret to scan. */
  onStartSetup: () => Promise<TwoFactorSecret>
  /** Confirms the setup with a code from the app; answers with the recovery codes. */
  onVerify: (code: string) => Promise<TwoFactorVerifyResult>
  /** Leaves the page once the new recovery codes have been saved. */
  onSetupDone: () => void
  /** Replaces the recovery codes. An empty code asks whether one is needed. */
  onRegenerate: (code: string) => Promise<RegenerateRecoveryCodesResult>
  /** Turns two-factor off. An empty code asks whether one is needed. */
  onDisable: (code: string) => Promise<unknown>
  /** Runs after it has been turned off (the page signs out). */
  onDisabled: () => Promise<unknown> | void
  /** The passkeys panel: above the danger zone, and hidden while setting up. */
  passkeys?: ReactNode
}

/** The API's way of saying "send a code with that". */
function isMissingVerificationCodeError(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 404 &&
    error.message.toLowerCase().includes("verification code is required")
  )
}

const needsCode = (error: unknown) =>
  (error instanceof ApiError && error.status === 401) ||
  isMissingVerificationCodeError(error)

/* -------------------------------------------------------------------------- */
/*  Shared pieces                                                              */
/* -------------------------------------------------------------------------- */

/** "Working…" beside a spinner, under a code field. */
function PendingLine({ children }: { children: ReactNode }) {
  const tCommon = useTranslations("kumo.common")
  return (
    <p role="status" className="flex items-center gap-2 text-kumo-subtle">
      <Loader size="sm" aria-label={tCommon("loading")} />
      {children}
    </p>
  )
}

/** A set of recovery codes to save, with a way to copy them all. */
function RecoveryCodes({
  codes,
  notice,
  doneLabel,
  onDone
}: {
  codes: string[]
  /** Shown above the codes, e.g. that two-factor is now on. */
  notice?: ReactNode
  doneLabel: string
  onDone: () => void
}) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")
  const tCommon = useTranslations("kumo.common")
  const [copied, setCopied] = useState(false)

  const copyAll = async () => {
    await navigator.clipboard.writeText(codes.join("\n"))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      {notice}
      <div className="grid gap-1.5">
        <h3 className="font-semibold">{tKumo("twoFactor.recoveryCodes")}</h3>
        <p className="text-kumo-subtle">
          {t("twoFactor.backupCodesDescription")}
        </p>
      </div>
      <ul className="grid list-none grid-cols-1 gap-x-8 gap-y-2 rounded-lg bg-kumo-tint px-5 py-4 sm:grid-cols-2">
        {codes.map((code, index) => (
          <li key={index} className="font-mono text-[0.9em]">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          icon={copied ? CheckIcon : CopyIcon}
          onClick={() => void copyAll()}
        >
          {copied ? tCommon("copied") : tKumo("twoFactor.copyAll")}
        </Button>
        <Button variant="primary" onClick={onDone}>
          {doneLabel}
        </Button>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  A change that may need a code                                              */
/* -------------------------------------------------------------------------- */

/**
 * The older page's flow, unchanged: try without a code first; the API then
 * says whether it wants a recent sign-in, a code, or neither. After signing
 * in again the code form shows. `submit` sends the change with a code (empty
 * at first); once it succeeds the form closes and `onDone` runs.
 */
function useCodeConfirmation<Result>({
  submit,
  onDone,
  failedMessage,
  onReset
}: {
  submit: (code: string) => Promise<Result>
  onDone: (result: Result) => Promise<unknown> | void
  failedMessage: string
  onReset?: () => void
}) {
  const [code, setCode] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [appCodeUsed, setAppCodeUsed] = useState(false)
  const [reauthOpen, setReauthOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const reset = () => {
    setShowForm(false)
    setAppCodeUsed(false)
    setCode("")
    onReset?.()
  }

  const run = async (value: string) => {
    setPending(true)
    try {
      const result = await submit(value)
      reset()
      await onDone(result)
    } catch (error) {
      if (isRecentAuthError(error)) {
        setReauthOpen(true)
        setCode("")
        return
      }
      // Without a code, this is the API asking for one.
      if (!value && needsCode(error)) {
        setShowForm(true)
        return
      }

      toast.error(failedMessage)
      setCode("")
    } finally {
      setPending(false)
    }
  }

  return {
    code,
    showForm,
    /** The app's code was just used to sign in again; the API takes it once. */
    appCodeUsed,
    pending,
    reset,
    /** The button that starts it: tries without a code. */
    start: () => {
      if (showForm || pending) return
      void run("")
    },
    /** A code being typed; sent once it is `length` long. */
    enter: (value: string, length: number) => {
      setCode(value)
      if (value.length === length) void run(value)
    },
    clearCode: () => setCode(""),
    /** For the recent sign-in dialog. */
    reauthDialog: {
      open: reauthOpen,
      onOpenChange: setReauthOpen,
      onVerified: (usedRecoveryCode: boolean) => {
        setCode("")
        setAppCodeUsed(!usedRecoveryCode)
        setShowForm(true)
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  Regenerate recovery codes                                                  */
/* -------------------------------------------------------------------------- */

function RegenerateCodes({
  onRegenerate,
  onCodes
}: Pick<TwoFactorViewProps, "onRegenerate"> & {
  onCodes: (codes: string[]) => void
}) {
  const t = useTranslations("account")
  const tCommon = useTranslations("kumo.common")
  const tKumo = useTranslations("kumo.account")
  const {
    code,
    showForm,
    appCodeUsed,
    pending,
    reset,
    start,
    enter,
    reauthDialog
  } = useCodeConfirmation({
    submit: onRegenerate,
    onDone: (result) => onCodes(result.recovery_codes),
    failedMessage: tKumo("twoFactor.regenerateFailed")
  })

  return (
    <div className="grid grid-cols-1 justify-items-start gap-4">
      {showForm ? (
        <>
          {appCodeUsed ? (
            <>
              <p className="text-kumo-subtle">
                {tKumo("twoFactor.regenerateBody")}
              </p>
              <p>{tKumo("twoFactor.nextCode")}</p>
            </>
          ) : (
            <p className="text-kumo-subtle">
              {tKumo("twoFactor.regenerateConfirm")}
            </p>
          )}
          <CodeInput
            label={tKumo("twoFactor.authenticatorCode")}
            value={code}
            onChange={(value) => enter(value, CODE_LENGTH.totp)}
            disabled={pending}
            autoFocus
          />
          {pending && (
            <PendingLine>{tKumo("twoFactor.regenerating")}</PendingLine>
          )}
          <Button onClick={reset} disabled={pending}>
            {tCommon("cancel")}
          </Button>
        </>
      ) : (
        <>
          <p className="text-kumo-subtle">
            {tKumo("twoFactor.regenerateBody")}
          </p>
          <Button
            icon={ArrowsClockwiseIcon}
            onClick={start}
            loading={pending}
            disabled={pending}
          >
            {tKumo("twoFactor.regenerate")}
          </Button>
        </>
      )}

      <RecentAuthDialog
        {...reauthDialog}
        description={t("twoFactor.recoveryCodesReauthDescription")}
        idPrefix="regenerate-recovery-codes-reauth"
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Turn off                                                                   */
/* -------------------------------------------------------------------------- */

function DisableTwoFactor({
  onDisable,
  onDisabled
}: Pick<TwoFactorViewProps, "onDisable" | "onDisabled">) {
  const t = useTranslations("account")
  const tCommon = useTranslations("kumo.common")
  const tKumo = useTranslations("kumo.account")
  const [useRecovery, setUseRecovery] = useState(false)
  const {
    code,
    showForm,
    appCodeUsed,
    pending,
    reset,
    start,
    enter,
    clearCode,
    reauthDialog
  } = useCodeConfirmation({
    submit: onDisable,
    onDone: async () => {
      toast.success(t("twoFactor.disabled"))
      await onDisabled()
    },
    failedMessage: tKumo("twoFactor.disableFailed"),
    onReset: () => setUseRecovery(false)
  })
  const handleCode = (value: string) =>
    enter(value, CODE_LENGTH[useRecovery ? "recovery" : "totp"])

  return (
    <div className="grid grid-cols-1 justify-items-start gap-4">
      {showForm ? (
        <>
          <p className="text-kumo-subtle">
            {useRecovery
              ? t("twoFactor.disableRecoveryConfirm")
              : appCodeUsed
                ? tKumo("twoFactor.nextCode")
                : t("twoFactor.disableConfirm")}
          </p>
          {useRecovery ? (
            <CodeInput
              key="recovery"
              kind="recovery"
              label={t("apiKeys.recoveryCode")}
              value={code}
              onChange={handleCode}
              disabled={pending}
              autoFocus
            />
          ) : (
            <CodeInput
              key="totp"
              label={tKumo("twoFactor.authenticatorCode")}
              value={code}
              onChange={handleCode}
              disabled={pending}
              autoFocus
            />
          )}
          {pending && <PendingLine>{tKumo("twoFactor.disabling")}</PendingLine>}
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={reset} disabled={pending}>
              {tCommon("cancel")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setUseRecovery((current) => !current)
                clearCode()
              }}
            >
              {useRecovery
                ? t("apiKeys.useAuthenticator")
                : t("apiKeys.useRecoveryCode")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-kumo-subtle">{t("twoFactor.disableWarning")}</p>
          <Button
            variant="destructive"
            icon={ShieldSlashIcon}
            onClick={start}
            loading={pending}
            disabled={pending}
          >
            {tKumo("twoFactor.disable")}
          </Button>
        </>
      )}

      <RecentAuthDialog
        {...reauthDialog}
        description={t("twoFactor.reauthDescription")}
        idPrefix="disable-2fa-reauth"
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Setup steps                                                                */
/* -------------------------------------------------------------------------- */

type SetupStep = "idle" | "generating" | "verifying" | "complete"

const STEP_ORDER: SetupStep[] = ["generating", "verifying", "complete"]

/** Each step's name, in the order above. */
const STEP_KEYS = [
  "twoFactor.stepScan",
  "twoFactor.stepEnter",
  "twoFactor.stepSave"
] as const

function Steps({ current }: { current: SetupStep }) {
  const t = useTranslations("kumo.account")
  const currentIndex = STEP_ORDER.indexOf(current)

  return (
    <ol aria-label={t("twoFactor.progress")} className="grid grid-cols-3 gap-3">
      {STEP_KEYS.map((key, index) => {
        const active = index === currentIndex
        const done = index < currentIndex
        return (
          <li
            key={key}
            aria-current={active ? "step" : undefined}
            className="grid content-start gap-2"
          >
            <span className="flex items-start gap-2">
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full text-xs tabular-nums",
                  active || done
                    ? "bg-kumo-brand text-white"
                    : "text-kumo-subtle ring ring-kumo-line"
                )}
              >
                {done ? (
                  <CheckIcon aria-hidden="true" size={12} weight="bold" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "min-w-0",
                  active ? "font-medium" : "text-kumo-subtle"
                )}
              >
                {done
                  ? t.rich("twoFactor.stepDone", {
                      step: t(key),
                      sr: (chunks) => <span className="sr-only">{chunks}</span>
                    })
                  : t(key)}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "h-0.5 rounded-full",
                active || done ? "bg-kumo-brand" : "bg-kumo-fill"
              )}
            />
          </li>
        )
      })}
    </ol>
  )
}

function QrStep({
  secret,
  onNext
}: {
  /** Null while the secret is being generated. */
  secret: TwoFactorSecret | null
  onNext: () => void
}) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")

  if (!secret) {
    return <PendingLine>{t("twoFactor.generating")}</PendingLine>
  }

  return (
    <div className="grid grid-cols-1 justify-items-start gap-5">
      <p className="text-kumo-subtle">{t("twoFactor.scanQR")}</p>
      {/* White in both themes: a QR code needs the contrast to scan. */}
      <div className="rounded-lg bg-white p-4 ring ring-kumo-line">
        <QRCodeSVG value={secret.provisioning_uri} size={200} />
      </div>
      <div className="grid max-w-full gap-2">
        <p className="text-kumo-subtle">{t("twoFactor.secretKey")}</p>
        <ClipboardText
          text={secret.secret}
          labels={{ copyAction: tKumo("copyToClipboard") }}
        />
      </div>
      <Button variant="primary" onClick={onNext}>
        {t("twoFactor.next")}
      </Button>
    </div>
  )
}

function VerifyStep({
  pending,
  onVerify,
  onBack
}: {
  pending: boolean
  onVerify: (code: string) => void
  onBack: () => void
}) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")
  const [code, setCode] = useState("")

  return (
    <div className="grid grid-cols-1 justify-items-start gap-5">
      <p className="text-kumo-subtle">{t("twoFactor.enterCode")}</p>
      <CodeInput
        label={tKumo("twoFactor.authenticatorCode")}
        value={code}
        onChange={(value) => {
          setCode(value)
          if (value.length === CODE_LENGTH.totp) onVerify(value)
        }}
        disabled={pending}
        autoFocus
      />
      {pending && <PendingLine>{t("twoFactor.verifying")}</PendingLine>}
      <Button onClick={onBack} disabled={pending}>
        {t("twoFactor.back")}
      </Button>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  View                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Two-factor authentication: its state and the two things that can be done
 * while it is on (new recovery codes, turning it off), or the three-step setup
 * while it is off. What is asked of the API, and in what order, is the current
 * page's; only what it renders differs.
 */
export function TwoFactorView({
  enabled,
  status,
  onStartSetup,
  onVerify,
  onSetupDone,
  onRegenerate,
  onDisable,
  onDisabled,
  passkeys
}: TwoFactorViewProps) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")
  const locale = useLocale()

  const [step, setStep] = useState<SetupStep>("idle")
  const [secret, setSecret] = useState<TwoFactorSecret | null>(null)
  const [starting, setStarting] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [newCodes, setNewCodes] = useState<string[] | null>(null)
  const [reauthOpen, setReauthOpen] = useState(false)
  const [reauthAction, setReauthAction] = useState<"setup" | "verify" | null>(
    null
  )
  const [verifyAttempt, setVerifyAttempt] = useState(0)

  const startSetup = async ({ afterReauth = false } = {}) => {
    setStarting(true)
    try {
      setSecret(null)
      setStep("generating")
      setSecret(await onStartSetup())
    } catch (error) {
      setStep("idle")

      if (isRecentAuthError(error)) {
        // Refused again straight after signing in: let the dialog stay open
        // and report the failure instead of closing without a message.
        if (afterReauth) throw error

        setReauthAction("setup")
        setReauthOpen(true)
        return
      }

      toast.error(tKumo("twoFactor.setupFailed"))
    } finally {
      setStarting(false)
    }
  }

  const verify = async (code: string) => {
    setVerifying(true)
    try {
      const result = await onVerify(code)
      setRecoveryCodes(result.recovery_codes)
      setStep("complete")
    } catch (error) {
      if (isRecentAuthError(error)) {
        setReauthAction("verify")
        setReauthOpen(true)
        return
      }

      // The API answers 404 once the pending setup has expired or been
      // cleared, so no code can succeed until setup starts again.
      if (error instanceof ApiError && error.status === 404) {
        setStep("idle")
        toast.error(tKumo("twoFactor.setupExpired"))
        return
      }

      toast.error(tKumo("twoFactor.invalidCode"))
    } finally {
      setVerifying(false)
    }
  }

  const handleReauthVerified = async () => {
    // Setup is retried automatically. A verification code may have expired
    // while the user signed in again, so the field is cleared for a fresh one.
    if (reauthAction === "setup") {
      await startSetup({ afterReauth: true })
    } else if (reauthAction === "verify") {
      setVerifyAttempt((attempt) => attempt + 1)
    }

    setReauthAction(null)
  }

  if (newCodes) {
    return (
      <div className="flex flex-col gap-6">
        <AccountHeader
          icon={<ShieldCheckIcon aria-hidden="true" size={24} />}
          title={tKumo("twoFactor.newCodes")}
          description={t("twoFactor.newRecoveryCodesDescription")}
        />
        <Panel title={tKumo("twoFactor.newCodes")}>
          <RecoveryCodes
            codes={newCodes}
            doneLabel={t("twoFactor.done")}
            onDone={() => setNewCodes(null)}
          />
        </Panel>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <AccountHeader
        icon={<ShieldCheckIcon aria-hidden="true" size={24} />}
        title={tKumo("twoFactor.title")}
        description={t("twoFactor.description")}
      />

      {/* On: its state, then the two things that can be done about it. */}
      {enabled && step === "idle" && (
        <>
          {status?.recovery_codes_exhausted && (
            <Banner
              variant="error"
              icon={<WarningCircleIcon weight="fill" />}
              description={tKumo("twoFactor.exhausted")}
            />
          )}
          {status?.recovery_codes_low && !status.recovery_codes_exhausted && (
            <Banner
              variant="alert"
              icon={<WarningIcon weight="fill" />}
              description={tKumo("twoFactor.low", {
                count: status.recovery_codes_remaining
              })}
            />
          )}

          <Panel title={t("apiKeys.status")} flush>
            <SettingList>
              <SettingRow label={tKumo("twoFactor.title")}>
                <Badge variant="success" appearance="dot">
                  {t("profile.twoFactorEnabled")}
                </Badge>
                {status?.verified_at && (
                  <time
                    dateTime={status.verified_at}
                    className="text-kumo-subtle tabular-nums"
                    suppressHydrationWarning
                  >
                    {tKumo("twoFactor.since", {
                      date: new Date(status.verified_at).toLocaleDateString(
                        locale,
                        { month: "short", day: "numeric", year: "numeric" }
                      )
                    })}
                  </time>
                )}
              </SettingRow>
              {status && (
                <SettingRow
                  label={tKumo("twoFactor.recoveryCodes")}
                  hint={tKumo("twoFactor.recoveryCodesHint")}
                >
                  <span className="tabular-nums">
                    {tKumo("twoFactor.remaining", {
                      count: status.recovery_codes_remaining
                    })}
                  </span>
                </SettingRow>
              )}
            </SettingList>
          </Panel>

          <Panel title={tKumo("twoFactor.regenerateTitle")}>
            <RegenerateCodes
              onRegenerate={onRegenerate}
              onCodes={setNewCodes}
            />
          </Panel>

          {passkeys}

          {status?.required ? (
            <Banner
              icon={<InfoIcon weight="fill" />}
              description={tKumo("twoFactor.required")}
            />
          ) : (
            <Panel title={tKumo("twoFactor.disableTitle")}>
              <DisableTwoFactor onDisable={onDisable} onDisabled={onDisabled} />
            </Panel>
          )}
        </>
      )}

      {/* Off: what it is, and a way to start. */}
      {!enabled && step === "idle" && (
        <Panel title={tKumo("twoFactor.setupTitle")}>
          <div className="grid grid-cols-1 justify-items-start gap-4">
            <p className="max-w-prose text-kumo-subtle">
              {tKumo("twoFactor.setupBody")}
            </p>
            <Button
              variant="primary"
              onClick={() => void startSetup()}
              loading={starting}
              disabled={starting}
            >
              {tKumo("setUp")}
            </Button>
          </div>
        </Panel>
      )}
      {!enabled && step === "idle" && passkeys}

      {/* Being set up. */}
      {step !== "idle" && (
        <>
          <Steps current={step} />
          <Panel title={tKumo(STEP_KEYS[STEP_ORDER.indexOf(step)])}>
            {step === "generating" && (
              <QrStep secret={secret} onNext={() => setStep("verifying")} />
            )}
            {step === "verifying" && (
              <VerifyStep
                key={verifyAttempt}
                pending={verifying}
                onVerify={(code) => void verify(code)}
                onBack={() => setStep("generating")}
              />
            )}
            {step === "complete" && (
              <RecoveryCodes
                codes={recoveryCodes}
                notice={
                  <Banner
                    icon={<CheckCircleIcon weight="fill" />}
                    title={tKumo("twoFactor.turnedOn")}
                    description={tKumo("twoFactor.signedOut")}
                  />
                }
                doneLabel={t("twoFactor.done")}
                onDone={onSetupDone}
              />
            )}
          </Panel>
        </>
      )}

      <RecentAuthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        onVerified={handleReauthVerified}
        description={t("twoFactor.setupReauthDescription")}
        idPrefix="setup-2fa-reauth"
      />
    </div>
  )
}
