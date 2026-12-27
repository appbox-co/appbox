"use client"

import { cn } from "@cloudflare/kumo"
import {
  OTPInput,
  REGEXP_ONLY_DIGITS_AND_CHARS,
  type SlotProps
} from "input-otp"

/** A six digit authenticator code, or an eight character recovery code. */
export type CodeKind = "totp" | "recovery"

export const CODE_LENGTH: Record<CodeKind, number> = { totp: 6, recovery: 8 }

function Slot({ char, hasFakeCaret, isActive }: SlotProps) {
  return (
    <span
      className={cn(
        "relative flex h-10 min-w-0 flex-1 items-center justify-center rounded-md bg-kumo-base font-mono text-base ring ring-kumo-line",
        isActive && "ring-2 ring-kumo-brand"
      )}
    >
      {char}
      {hasFakeCaret && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-4 w-px animate-pulse bg-kumo-default motion-reduce:animate-none"
        />
      )}
    </span>
  )
}

interface CodeInputProps {
  kind?: CodeKind
  /** Names the field for assistive technology; there is no visible label inside it. */
  label: string
  value: string
  /** Called with the code in upper case; the caller decides when it is complete. */
  onChange: (value: string) => void
  id?: string
  disabled?: boolean
  required?: boolean
  autoFocus?: boolean
}

/**
 * One box per character, split into two groups, as the older design enters
 * codes. Authenticator codes take digits; recovery codes take letters as well.
 */
export function CodeInput({
  kind = "totp",
  label,
  value,
  onChange,
  id,
  disabled = false,
  required = false,
  autoFocus = false
}: CodeInputProps) {
  const length = CODE_LENGTH[kind]
  const half = length / 2

  return (
    <OTPInput
      id={id}
      aria-label={label}
      maxLength={length}
      minLength={required ? length : undefined}
      value={value}
      onChange={(next) => onChange(next.toUpperCase())}
      // Recovery codes come as XXXX-XXXX, which the pattern below refuses, and
      // some apps copy "123 456", which would be cut to "123 45" and sent.
      pasteTransformer={(text) => text.replace(/[^A-Z0-9]/gi, "")}
      disabled={disabled}
      required={required}
      autoFocus={autoFocus}
      autoComplete="one-time-code"
      inputMode={kind === "totp" ? "numeric" : "text"}
      pattern={kind === "recovery" ? REGEXP_ONLY_DIGITS_AND_CHARS : undefined}
      // At these widths a box is 36px wide. In a narrower place, such as the
      // dialog or a phone, the boxes shrink to fit.
      containerClassName={cn(
        "flex w-full items-center gap-2",
        kind === "recovery" ? "max-w-87" : "max-w-66",
        disabled && "opacity-60"
      )}
      render={({ slots }) => (
        <>
          <span className="flex flex-1 gap-1.5">
            {slots.slice(0, half).map((slot, index) => (
              <Slot key={index} {...slot} />
            ))}
          </span>
          <span aria-hidden="true" className="h-px w-2 bg-kumo-line" />
          <span className="flex flex-1 gap-1.5">
            {slots.slice(half).map((slot, index) => (
              <Slot key={index} {...slot} />
            ))}
          </span>
        </>
      )}
    />
  )
}
