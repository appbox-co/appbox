"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Select } from "@cloudflare/kumo"
import {
  ArrowCircleUpIcon,
  ArrowClockwiseIcon,
  LightningIcon,
  PlayIcon,
  SnowflakeIcon,
  StopIcon,
  TrashIcon
} from "@phosphor-icons/react"
import { toast } from "sonner"
import {
  failHandoffWindow,
  finishBrowserHandoff,
  openHandoffWindow
} from "@/api/custom-buttons/browser-handoff"
import type { CustomButton } from "@/api/custom-buttons/custom-buttons"
import {
  useCustomButtons,
  useTriggerCustomButton
} from "@/api/custom-buttons/hooks/use-custom-buttons"
import { useCylo } from "@/api/cylos/hooks/use-cylos"
import {
  useFreezeApp,
  useRestartApp,
  useStartApp,
  useStopApp,
  useSwitchVersion,
  useUnfreezeApp,
  useUninstallApp,
  useUpdateApp
} from "@/api/installed-apps/hooks/use-installed-apps"
import type { InstalledApp } from "@/api/installed-apps/installed-apps"
import { isLaunchWeekEnabled } from "@/config/launch-week-flags"
import {
  clearInactiveFieldValues,
  fieldConditionsMet,
  getFieldActivity
} from "@/lib/install-validation"
import { useAuth } from "@/providers/auth-provider"
import { toFieldValue } from "../install/logic"
import { ActionDialog } from "../ui/actions-dialog"
import { ActionFormField } from "./actions-field"
import {
  getVersionTimestamp,
  HIDDEN_BUTTON_FIELD_TYPES,
  mapButtonFieldToConfig,
  validateButtonField,
  type ButtonField
} from "./actions-logic"

/**
 * Drops the error of an earlier try, so that a dialog doesn't open with it.
 * Only after an error: a reset would also let go of a request still running.
 */
function clearError(mutation: { isError: boolean; reset: () => void }) {
  if (mutation.isError) mutation.reset()
}

interface AppActionsProps {
  app: InstalledApp
  startOnlyActionable?: boolean
}

/**
 * Everything that can be done to an installed app: power, update, version,
 * freeze, uninstall and the app's own buttons. A bare row of buttons, for the
 * page to place inside its "Actions" panel.
 */
export function AppActions({
  app,
  startOnlyActionable = false
}: AppActionsProps) {
  const t = useTranslations("appboxmanager.appDetail")
  const tCommon = useTranslations("kumo.common")
  const tk = useTranslations("kumo.installed")
  const { isAdmin } = useAuth()
  const { data: cylo } = useCylo(app.cylo_id)
  const [uninstallOpen, setUninstallOpen] = useState(false)
  const [updateConfirmOpen, setUpdateConfirmOpen] = useState(false)
  const [freezeConfirmOpen, setFreezeConfirmOpen] = useState(false)
  const [unfreezeConfirmOpen, setUnfreezeConfirmOpen] = useState(false)
  const [customConfirmId, setCustomConfirmId] = useState<number | null>(null)
  const [selectedSwitchVersionId, setSelectedSwitchVersionId] = useState("")
  const [switchConfirmOpen, setSwitchConfirmOpen] = useState(false)

  const startMutation = useStartApp()
  const stopMutation = useStopApp()
  const restartMutation = useRestartApp()
  const updateMutation = useUpdateApp()
  const uninstallMutation = useUninstallApp()
  const switchVersionMutation = useSwitchVersion()
  const freezeMutation = useFreezeApp()
  const unfreezeMutation = useUnfreezeApp()
  const triggerMutation = useTriggerCustomButton()

  const { data: customButtons = [] } = useCustomButtons(app.id)
  const customFieldValues = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(app.custom_fields ?? {}).map(([name, field]) => [
          name,
          field && typeof field === "object"
            ? String(field.defaultValue ?? "")
            : String(field ?? "")
        ])
      ),
    [app.custom_fields]
  )
  const visibleCustomButtons = useMemo(
    () =>
      customButtons.filter((button) =>
        fieldConditionsMet(
          { conditions: button.visibilityConditions ?? button.conditions },
          app.custom_fields ?? {},
          customFieldValues
        )
      ),
    [customButtons, app.custom_fields, customFieldValues]
  )

  const freezeEnabled = isLaunchWeekEnabled("day_5", isAdmin)
  const isFrozen = app.status === "frozen"
  const isRunning = app.status === "online"
  const isStopped = app.status === "offline" || app.status === "inactive"
  const isCyloRestarting = cylo?.status === "restarting"
  const isVmControlPending =
    app.vm_control_pending === true ||
    (app.windows_preshutdown_enabled === true &&
      (startMutation.isPending ||
        stopMutation.isPending ||
        restartMutation.isPending))
  const isTransitioning =
    isVmControlPending ||
    isCyloRestarting ||
    isFrozen ||
    app.status === "restarting" ||
    app.status === "installing" ||
    app.status === "failed" ||
    app.status === "updating" ||
    app.status === "deleting"
  const isRecoverableStopped = !app.enabled && app.state === 0

  const updateText = app.update_text?.trim()
  const defaultVersion = app.default_version?.trim()
  const updateTargetVersion = (app.available_versions ?? []).find(
    (v) => v.version === defaultVersion
  )
  const updateVersionId =
    updateTargetVersion?.id ?? app.available_versions?.[0]?.id
  const hasUpdate =
    app.can_update &&
    !!defaultVersion &&
    defaultVersion.length > 0 &&
    defaultVersion !== app.version
  const currentVersion = (app.available_versions ?? []).find(
    (v) => v.version === app.version
  )
  const currentVersionTimestamp = getVersionTimestamp(currentVersion)
  const switchableVersions = (app.available_versions ?? []).filter((v) => {
    if (v.version === app.version) return false
    // Avoid showing the default update target in both places.
    if (hasUpdate && defaultVersion && v.version === defaultVersion)
      return false
    if (!app.allow_downgrade) {
      const targetVersionTimestamp = getVersionTimestamp(v)
      if (
        currentVersionTimestamp !== null &&
        targetVersionTimestamp !== null &&
        targetVersionTimestamp <= currentVersionTimestamp
      ) {
        return false
      }
    }
    return true
  })
  const showSwitcher = app.can_update && switchableVersions.length >= 1
  const selectedSwitchVersion = switchableVersions.find(
    (v) => String(v.id) === selectedSwitchVersionId
  )

  const handleUninstall = () => {
    if (isVmControlPending) return
    uninstallMutation.mutate(app.id, {
      onSuccess: () => {
        setUninstallOpen(false)
      }
    })
  }

  const updateNotes = updateText && (
    <p className="whitespace-pre-line text-kumo-default">{updateText}</p>
  )

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {app.vm_control_pending && (
          <p role="status" className="w-full text-kumo-subtle">
            {t("vmControlPending")}
          </p>
        )}

        {/* Start */}
        <Button
          icon={PlayIcon}
          loading={startMutation.isPending}
          disabled={isRunning || isTransitioning || startMutation.isPending}
          onClick={() => startMutation.mutate(app.id)}
        >
          {t("start")}
        </Button>

        {/* Stop */}
        <Button
          icon={StopIcon}
          loading={stopMutation.isPending}
          disabled={
            startOnlyActionable ||
            isStopped ||
            isTransitioning ||
            stopMutation.isPending
          }
          onClick={() => stopMutation.mutate(app.id)}
        >
          {t("stop")}
        </Button>

        {/* Restart */}
        <Button
          icon={ArrowClockwiseIcon}
          loading={restartMutation.isPending}
          disabled={
            startOnlyActionable ||
            isStopped ||
            isTransitioning ||
            restartMutation.isPending
          }
          onClick={() => restartMutation.mutate(app.id)}
        >
          {t("restart")}
        </Button>

        {/* Update */}
        {hasUpdate && (
          <Button
            icon={ArrowCircleUpIcon}
            loading={updateMutation.isPending}
            disabled={
              startOnlyActionable ||
              isVmControlPending ||
              app.status === "installing" ||
              app.power_only ||
              updateMutation.isPending
            }
            onClick={() => {
              clearError(updateMutation)
              setUpdateConfirmOpen(true)
            }}
          >
            {t("update")} ({defaultVersion})
          </Button>
        )}

        {/* Switch version: choosing one asks for confirmation */}
        {showSwitcher && (
          <Select
            aria-label={t("switchVersion")}
            placeholder={t("switchVersion")}
            className="w-56"
            // Kumo shows the placeholder for null; "" would count as a value.
            value={selectedSwitchVersionId || null}
            onValueChange={(val) => {
              if (val === null) return
              setSelectedSwitchVersionId(val)
              clearError(switchVersionMutation)
              setSwitchConfirmOpen(true)
            }}
            renderValue={(val) =>
              switchableVersions.find((v) => String(v.id) === val)?.version ??
              null
            }
            disabled={
              startOnlyActionable ||
              isTransitioning ||
              app.power_only ||
              switchVersionMutation.isPending
            }
          >
            {switchableVersions.map((v) => (
              <Select.Option key={v.id} value={String(v.id)}>
                <span className="tabular-nums">{v.version}</span>
              </Select.Option>
            ))}
          </Select>
        )}

        {/* Freeze / Unfreeze */}
        {freezeEnabled && !isFrozen && (
          <Button
            icon={SnowflakeIcon}
            loading={freezeMutation.isPending}
            disabled={
              (startOnlyActionable && !isStopped) ||
              isTransitioning ||
              app.power_only ||
              freezeMutation.isPending
            }
            onClick={() => {
              clearError(freezeMutation)
              setFreezeConfirmOpen(true)
            }}
          >
            {t("freeze")}
          </Button>
        )}
        {freezeEnabled && isFrozen && (
          <Button
            icon={PlayIcon}
            loading={unfreezeMutation.isPending}
            disabled={
              isVmControlPending || app.power_only || unfreezeMutation.isPending
            }
            onClick={() => {
              clearError(unfreezeMutation)
              setUnfreezeConfirmOpen(true)
            }}
          >
            {t("unfreeze")}
          </Button>
        )}

        {/* Uninstall */}
        <Button
          variant="secondary-destructive"
          icon={TrashIcon}
          disabled={
            isVmControlPending ||
            app.power_only ||
            (startOnlyActionable && !isRecoverableStopped)
          }
          onClick={() => {
            clearError(uninstallMutation)
            setUninstallOpen(true)
          }}
        >
          {t("uninstall")}
        </Button>

        {/* Custom buttons — fetched from buttons/instance API */}
        {visibleCustomButtons.map((btn) => (
          <CustomButtonItem
            key={btn.id}
            button={btn}
            isTransitioning={
              isTransitioning || startOnlyActionable || !!app.power_only
            }
            isPending={triggerMutation.isPending && customConfirmId === btn.id}
            onConfirm={(payload) => {
              if (isVmControlPending) return
              let popup: Window | null = null
              if (btn.resultMode === "browser_handoff") {
                try {
                  popup = openHandoffWindow()
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : tk("popupsBlocked")
                  )
                  return
                }
              }
              setCustomConfirmId(btn.id)
              triggerMutation.mutate(
                { button: btn, payload },
                {
                  onSuccess: (admission) => {
                    if (popup && admission) {
                      void finishBrowserHandoff(popup, admission).catch(
                        (error: Error) => toast.error(error.message)
                      )
                    } else if (popup) {
                      failHandoffWindow(popup)
                    }
                  },
                  onError: () => {
                    if (popup) failHandoffWindow(popup)
                  },
                  onSettled: () => setCustomConfirmId(null)
                }
              )
            }}
          />
        ))}
      </div>

      {/* Update confirmation dialog */}
      <ActionDialog
        open={updateConfirmOpen}
        onOpenChange={(next) =>
          !updateMutation.isPending && setUpdateConfirmOpen(next)
        }
        wide={Boolean(updateText)}
        title={t("update")}
        description={
          <>
            {updateNotes}
            {hasUpdate && defaultVersion && (
              <p>
                {tk("updateQuestion", {
                  name: app.display_name,
                  from: app.version,
                  to: defaultVersion
                })}
              </p>
            )}
          </>
        }
        error={
          updateMutation.isError
            ? (updateMutation.error?.message ?? tk("updateFailed"))
            : undefined
        }
        cancelLabel={tCommon("cancel")}
        cancelDisabled={updateMutation.isPending}
        onCancel={() => setUpdateConfirmOpen(false)}
        confirmLabel={tCommon("confirm")}
        confirmLoading={updateMutation.isPending}
        confirmDisabled={
          isVmControlPending || updateMutation.isPending || !updateVersionId
        }
        onConfirm={() => {
          if (isVmControlPending || !hasUpdate || !updateVersionId) return
          updateMutation.mutate(
            {
              id: app.id,
              // Backend uses default version for this endpoint, but pass
              // matching version id when available for consistency.
              versionId: updateVersionId
            },
            {
              onSuccess: () => setUpdateConfirmOpen(false)
            }
          )
        }}
      />

      {/* Freeze confirmation dialog */}
      <ActionDialog
        open={freezeConfirmOpen}
        onOpenChange={(next) =>
          !freezeMutation.isPending && setFreezeConfirmOpen(next)
        }
        title={tk("namedAction.freeze", { name: app.display_name })}
        description={t("confirmFreeze")}
        error={
          freezeMutation.isError
            ? (freezeMutation.error?.message ?? tk("freezeFailed"))
            : undefined
        }
        cancelLabel={tCommon("cancel")}
        cancelDisabled={freezeMutation.isPending}
        onCancel={() => setFreezeConfirmOpen(false)}
        confirmLabel={tCommon("confirm")}
        confirmLoading={freezeMutation.isPending}
        confirmDisabled={isVmControlPending || freezeMutation.isPending}
        onConfirm={() => {
          if (isVmControlPending) return
          freezeMutation.mutate(app.id, {
            onSuccess: () => setFreezeConfirmOpen(false)
          })
        }}
      />

      {/* Unfreeze confirmation dialog */}
      <ActionDialog
        open={unfreezeConfirmOpen}
        onOpenChange={(next) =>
          !unfreezeMutation.isPending && setUnfreezeConfirmOpen(next)
        }
        title={tk("namedAction.unfreeze", { name: app.display_name })}
        description={t("confirmUnfreeze")}
        error={
          unfreezeMutation.isError
            ? (unfreezeMutation.error?.message ?? tk("unfreezeFailed"))
            : undefined
        }
        cancelLabel={tCommon("cancel")}
        cancelDisabled={unfreezeMutation.isPending}
        onCancel={() => setUnfreezeConfirmOpen(false)}
        confirmLabel={tCommon("confirm")}
        confirmLoading={unfreezeMutation.isPending}
        confirmDisabled={isVmControlPending || unfreezeMutation.isPending}
        onConfirm={() => {
          if (isVmControlPending) return
          unfreezeMutation.mutate(app.id, {
            onSuccess: () => setUnfreezeConfirmOpen(false)
          })
        }}
      />

      {/* Uninstall confirmation dialog */}
      <ActionDialog
        alert
        open={uninstallOpen}
        onOpenChange={(next) =>
          !uninstallMutation.isPending && setUninstallOpen(next)
        }
        title={tk("namedAction.uninstall", { name: app.display_name })}
        description={t("confirmUninstall")}
        error={
          uninstallMutation.isError
            ? uninstallMutation.error?.message || tk("uninstallFailed")
            : undefined
        }
        cancelLabel={tCommon("cancel")}
        cancelDisabled={uninstallMutation.isPending}
        onCancel={() => setUninstallOpen(false)}
        destructive
        confirmLabel={t("uninstall")}
        confirmLoading={uninstallMutation.isPending}
        confirmDisabled={isVmControlPending || uninstallMutation.isPending}
        onConfirm={handleUninstall}
      />

      {/* Switch version confirmation dialog */}
      <ActionDialog
        open={switchConfirmOpen}
        onOpenChange={(next) =>
          !switchVersionMutation.isPending && setSwitchConfirmOpen(next)
        }
        wide={Boolean(updateText)}
        title={t("switchVersion")}
        description={
          <>
            {updateNotes}
            <p>
              {selectedSwitchVersion
                ? tk("switchQuestion", {
                    from: app.version,
                    to: selectedSwitchVersion.version
                  })
                : tk("switchNothingSelected")}
            </p>
          </>
        }
        error={
          switchVersionMutation.isError
            ? switchVersionMutation.error?.message || tk("switchFailed")
            : undefined
        }
        cancelLabel={tCommon("cancel")}
        cancelDisabled={switchVersionMutation.isPending}
        onCancel={() => {
          setSwitchConfirmOpen(false)
          setSelectedSwitchVersionId("")
        }}
        confirmLabel={tCommon("confirm")}
        confirmLoading={switchVersionMutation.isPending}
        confirmDisabled={
          isVmControlPending ||
          !selectedSwitchVersionId ||
          switchVersionMutation.isPending
        }
        onConfirm={() => {
          if (isVmControlPending || !selectedSwitchVersionId) return
          switchVersionMutation.mutate(
            {
              id: app.id,
              versionId: Number(selectedSwitchVersionId)
            },
            {
              onSuccess: () => {
                setSwitchConfirmOpen(false)
                setSelectedSwitchVersionId("")
              }
            }
          )
        }}
      />
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*  Custom button item with its confirm dialog                                 */
/* -------------------------------------------------------------------------- */

function CustomButtonItem({
  button,
  isTransitioning,
  isPending,
  onConfirm
}: {
  button: CustomButton
  isTransitioning: boolean
  isPending: boolean
  onConfirm: (payload?: Record<string, unknown>) => void
}) {
  const t = useTranslations("appboxmanager.appDetail")
  const tCommon = useTranslations("kumo.common")
  const tk = useTranslations("kumo.installed")
  const [open, setOpen] = useState(false)
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const formFields = useMemo(() => {
    const fields = button.inputForm?.fields
    if (!fields || typeof fields !== "object") return []
    return Object.entries(fields).filter(([, field]) => {
      return (
        !!field &&
        typeof field === "object" &&
        !HIDDEN_BUTTON_FIELD_TYPES.has(field.type)
      )
    }) as Array<[string, ButtonField]>
  }, [button.inputForm?.fields])

  const hasForm = formFields.length > 0
  const visibleFormFields = useMemo(() => {
    const active = getFieldActivity(Object.fromEntries(formFields), fieldValues)
    return formFields.filter(([name]) => active[name])
  }, [formFields, fieldValues])

  const openDialog = () => {
    if (hasForm) {
      const nextValues: Record<string, string> = {}
      formFields.forEach(([name, field]) => {
        const defaultValue = field.defaultValue
        if (typeof defaultValue === "boolean") {
          nextValues[name] = defaultValue ? "1" : "0"
        } else if (defaultValue == null) {
          nextValues[name] = ""
        } else {
          nextValues[name] = String(defaultValue)
        }
      })
      setFieldValues(nextValues)
      setFieldErrors({})
    }
    setOpen(true)
  }

  const handleFieldChange = (name: string, value: string) => {
    setFieldValues((prev) =>
      clearInactiveFieldValues(Object.fromEntries(formFields), {
        ...prev,
        [name]: value
      })
    )
    setFieldErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const handleConfirm = () => {
    if (hasForm) {
      const errors: Record<string, string> = {}
      visibleFormFields.forEach(([name, field]) => {
        const value = fieldValues[name] ?? ""
        const error = validateButtonField(value, field, t)
        if (error) errors[name] = error
      })
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
        return
      }
    }

    const payload: Record<string, unknown> = {}
    if (hasForm) {
      visibleFormFields.forEach(([name, field]) => {
        const raw = fieldValues[name] ?? ""
        if (field.type === "number") {
          payload[name] = raw === "" ? null : Number(raw)
        } else if (field.type === "switch") {
          payload[name] = raw === "1" || raw === "true" ? 1 : 0
        } else {
          payload[name] = raw
        }
      })
    }

    setOpen(false)
    onConfirm(hasForm ? payload : undefined)
  }

  return (
    <>
      <Button
        className="max-w-full min-w-0"
        // The app's own colour marks the icon; the label keeps the text colour
        // so that it stays readable in both themes.
        icon={
          button.iconColor ? (
            <LightningIcon
              className="shrink-0"
              style={{ color: button.iconColor }}
            />
          ) : (
            LightningIcon
          )
        }
        loading={isPending}
        disabled={isTransitioning || isPending}
        onClick={openDialog}
      >
        <span className="truncate">{button.label}</span>
      </Button>

      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        wide={hasForm}
        title={button.dialogTitle ?? button.label}
        description={
          button.dialogText ?? tk("runQuestion", { label: button.label })
        }
        cancelLabel={tCommon("cancel")}
        onCancel={() => setOpen(false)}
        confirmLabel={tk("run")}
        onConfirm={handleConfirm}
      >
        {hasForm && (
          <div className="grid grid-cols-1 gap-5">
            {visibleFormFields.map(([name, field]) => (
              <ActionFormField
                key={name}
                config={mapButtonFieldToConfig(name, field)}
                value={fieldValues[name] ?? ""}
                error={fieldErrors[name]}
                onChange={(next) => handleFieldChange(name, toFieldValue(next))}
              />
            ))}
          </div>
        )}
      </ActionDialog>
    </>
  )
}
