"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Badge,
  Banner,
  Button,
  Input,
  LinkButton,
  SkeletonLine
} from "@cloudflare/kumo"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  PencilSimpleIcon,
  UserCircleIcon,
  WarningCircleIcon,
  WarningIcon
} from "@phosphor-icons/react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { kumoRoutes } from "../kumo-routes"
import type { Loadable } from "../shared"
import { Panel } from "../ui/panel"
import { AccountHeader, SettingList, SettingRow } from "./setting-list"

export interface ProfileSummary {
  alias: string
  email: string
  created_at: string
}

export interface ProfileViewProps {
  profile: Loadable<ProfileSummary>
  twoFactorEnabled: boolean
  /** Saves a new display name. Rejects if that fails. */
  onSaveAlias: (alias: string) => Promise<unknown>
  /** Changes the password. Rejects if that fails. */
  onChangePassword: (data: {
    current_password: string
    new_password: string
  }) => Promise<unknown>
}

/* -------------------------------------------------------------------------- */
/*  Display name                                                               */
/* -------------------------------------------------------------------------- */

/** The display name, editable in place: Enter saves, Escape cancels. */
function DisplayName({
  alias,
  onSave
}: {
  alias: string
  onSave: (alias: string) => Promise<unknown>
}) {
  const t = useTranslations("account")
  const tc = useTranslations("common")
  const tKeys = useTranslations("account.apiKeys")
  const tKumo = useTranslations("kumo.account")
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)

  const cancel = () => {
    setEditing(false)
    setValue("")
  }

  const save = async () => {
    if (!value.trim() || saving) return
    setSaving(true)
    try {
      await onSave(value.trim())
      toast.success(tc("toast.displayNameUpdated"))
      setEditing(false)
    } catch {
      toast.error(tc("toast.displayNameFailed"))
    } finally {
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <>
        <span className="min-w-0 truncate">{alias}</span>
        <Button
          size="sm"
          icon={PencilSimpleIcon}
          onClick={() => {
            setValue(alias ?? "")
            setEditing(true)
          }}
        >
          {tKeys("edit")}
        </Button>
      </>
    )
  }

  return (
    <>
      <Input
        aria-label={tKumo("profile.displayName")}
        className="w-56 max-w-full"
        value={value}
        placeholder={t("profile.aliasPlaceholder")}
        autoFocus
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") void save()
          if (event.key === "Escape") cancel()
        }}
      />
      <Button
        variant="primary"
        loading={saving}
        disabled={saving}
        onClick={() => void save()}
      >
        {tKeys("save")}
      </Button>
      <Button variant="ghost" disabled={saving} onClick={cancel}>
        {tKeys("cancel")}
      </Button>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*  Password                                                                   */
/* -------------------------------------------------------------------------- */

// The current form's rules, unchanged. An empty field's message is written
// where the field is rendered, in the page's language.
const passwordSchema = z
  .object({
    current_password: z.string().min(1),
    new_password: z.string().min(8),
    confirm_password: z.string().min(1)
  })
  .refine((data) => data.new_password === data.confirm_password, {
    path: ["confirm_password"]
  })

type PasswordFormValues = z.infer<typeof passwordSchema>

function PasswordForm({
  onChangePassword
}: Pick<ProfileViewProps, "onChangePassword">) {
  const t = useTranslations("account")
  const tKumo = useTranslations("kumo.account")
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: ""
    }
  })

  const onSubmit = async (data: PasswordFormValues) => {
    try {
      await onChangePassword({
        current_password: data.current_password,
        new_password: data.new_password
      })
      toast.success(t("password.successSigningOut"))
      reset()
    } catch {
      // The current form's own message, which has no translation string.
      toast.error(tKumo("profile.passwordFailed"))
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid grid-cols-1 gap-5"
      noValidate
    >
      <Banner
        variant="alert"
        icon={<WarningIcon weight="fill" />}
        description={t("password.sessionWarning")}
      />
      <div className="grid max-w-sm grid-cols-1 gap-4">
        <Input
          type="password"
          label={tKumo("profile.currentPassword")}
          autoComplete="current-password"
          error={
            errors.current_password ? tKumo("profile.required") : undefined
          }
          {...register("current_password")}
        />
        <Input
          type="password"
          label={tKumo("profile.newPassword")}
          autoComplete="new-password"
          error={errors.new_password ? t("password.minLength") : undefined}
          {...register("new_password")}
        />
        <Input
          type="password"
          label={tKumo("profile.confirmPassword")}
          autoComplete="new-password"
          error={errors.confirm_password ? t("password.mismatch") : undefined}
          {...register("confirm_password")}
        />
      </div>
      <div className="flex">
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          disabled={isSubmitting}
        >
          {tKumo("profile.changePassword")}
        </Button>
      </div>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/*  View                                                                       */
/* -------------------------------------------------------------------------- */

function ProfileSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="divide-y divide-kumo-hairline rounded-lg bg-kumo-base shadow-xs ring ring-kumo-line"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-5 py-5">
          <SkeletonLine className="h-2.5 w-32 rounded-full" />
          <SkeletonLine className="ms-auto h-2.5 w-40 rounded-full" />
        </div>
      ))}
    </div>
  )
}

/**
 * The account's own details as a list of settings (name, email, two-factor,
 * age), then the password form. One column, as Cloudflare lays out a profile.
 */
export function ProfileView({
  profile,
  twoFactorEnabled,
  onSaveAlias,
  onChangePassword
}: ProfileViewProps) {
  const t = useTranslations("account")
  const tc = useTranslations("common")
  const tKumo = useTranslations("kumo.account")
  const locale = useLocale()

  return (
    <div className="flex flex-col gap-6">
      <AccountHeader
        icon={<UserCircleIcon aria-hidden="true" size={24} />}
        title={t("profile.title")}
        description={t("profile.description")}
      />

      {profile.status === "loading" && <ProfileSkeleton />}

      {profile.status === "error" && (
        <Banner
          variant="error"
          icon={<WarningCircleIcon weight="fill" />}
          title={tc("errors.loadProfileFailed")}
        />
      )}

      {profile.status === "ready" && (
        <>
          <Panel title={tKumo("profile.details")} flush>
            <SettingList>
              <SettingRow
                label={tKumo("profile.displayName")}
                hint={tKumo("profile.displayNameHint")}
              >
                <DisplayName alias={profile.data.alias} onSave={onSaveAlias} />
              </SettingRow>
              <SettingRow label={t("profile.email")}>
                <span className="font-mono text-[0.9em] break-all">
                  {profile.data.email}
                </span>
              </SettingRow>
              <SettingRow
                label={tKumo("twoFactor.title")}
                hint={tKumo("profile.twoFactorHint")}
              >
                <Badge
                  variant={twoFactorEnabled ? "success" : "warning"}
                  appearance="dot"
                >
                  {twoFactorEnabled
                    ? t("profile.twoFactorEnabled")
                    : t("profile.twoFactorDisabled")}
                </Badge>
                <LinkButton
                  href={kumoRoutes.twoFactor}
                  size="sm"
                  variant="secondary"
                >
                  {twoFactorEnabled ? tKumo("profile.manage") : tKumo("setUp")}
                </LinkButton>
              </SettingRow>
              <SettingRow label={t("profile.memberSince")}>
                <time
                  dateTime={profile.data.created_at}
                  className="tabular-nums"
                  suppressHydrationWarning
                >
                  {new Date(profile.data.created_at).toLocaleDateString(
                    locale,
                    { month: "long", day: "numeric", year: "numeric" }
                  )}
                </time>
              </SettingRow>
            </SettingList>
          </Panel>

          <Panel title={tKumo("profile.changePassword")}>
            <PasswordForm onChangePassword={onChangePassword} />
          </Panel>
        </>
      )}
    </div>
  )
}
