import { useState, type InputHTMLAttributes, type ReactNode } from "react"
import type { UseFormRegisterReturn } from "react-hook-form"
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

const inputSurfaceClass =
  "h-12 rounded-[10px] border border-[#E2E8F0] bg-white text-base leading-6 text-[#0F172A] placeholder:text-[#64748B]/75 transition-colors duration-150 ease-out hover:border-[#CBD5E1] focus-visible:border-[#B02700] focus-visible:ring-4 focus-visible:ring-[#B02700]/12 aria-invalid:border-[#BA1A1A] aria-invalid:ring-4 aria-invalid:ring-[#BA1A1A]/12 md:text-[15px] motion-reduce:transition-none"

interface AuthTextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "className"
> {
  id: string
  label: string
  error?: string
  hint?: string
  registration: UseFormRegisterReturn
}

export function AuthTextField({
  id,
  label,
  error,
  hint,
  registration,
  ...inputProps
}: AuthTextFieldProps) {
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel
        htmlFor={id}
        className="text-[14px] leading-5 font-semibold text-[#0F172A]"
      >
        {label}
      </FieldLabel>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
        {...inputProps}
        {...registration}
        className={cn(inputSurfaceClass, "px-3.5")}
      />
      {error ? (
        <FieldError
          id={messageId}
          className="flex items-start gap-1.5 text-[13px] leading-[18px] text-[#BA1A1A]"
        >
          <AlertCircle
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </FieldError>
      ) : hint ? (
        <FieldDescription
          id={messageId}
          className="text-[13px] leading-[18px] text-[#64748B]"
        >
          {hint}
        </FieldDescription>
      ) : null}
    </Field>
  )
}

interface AuthPasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "type" | "className"
> {
  id: string
  label: string
  error?: string
  hint?: string
  registration: UseFormRegisterReturn
}

export function AuthPasswordField({
  id,
  label,
  error,
  hint,
  registration,
  ...inputProps
}: AuthPasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel
        htmlFor={id}
        className="text-[14px] leading-5 font-semibold text-[#0F172A]"
      >
        {label}
      </FieldLabel>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          {...inputProps}
          {...registration}
          className={cn(inputSurfaceClass, "pr-12 pl-3.5")}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 size-9 -translate-y-1/2 rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:ring-2 focus-visible:ring-[#B02700]/40 motion-reduce:transition-none"
        >
          {visible ? (
            <EyeOff className="size-[18px]" aria-hidden="true" />
          ) : (
            <Eye className="size-[18px]" aria-hidden="true" />
          )}
        </Button>
      </div>
      {error ? (
        <FieldError
          id={messageId}
          className="flex items-start gap-1.5 text-[13px] leading-[18px] text-[#BA1A1A]"
        >
          <AlertCircle
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </FieldError>
      ) : hint ? (
        <FieldDescription
          id={messageId}
          className="text-[13px] leading-[18px] text-[#64748B]"
        >
          {hint}
        </FieldDescription>
      ) : null}
    </Field>
  )
}

export function AuthErrorAlert({ message }: { message?: string }) {
  if (!message) return null

  return (
    <Alert
      variant="destructive"
      className="rounded-[10px] border-[#93000A]/15 bg-[#FFDAD6] px-3.5 py-3 text-[#93000A]"
    >
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      <AlertDescription className="text-[13px] leading-[18px] font-medium text-[#93000A]">
        {message}
      </AlertDescription>
    </Alert>
  )
}

interface AuthSubmitButtonProps {
  pending: boolean
  idleLabel: ReactNode
  pendingLabel: ReactNode
}

export function AuthSubmitButton({
  pending,
  idleLabel,
  pendingLabel,
}: AuthSubmitButtonProps) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={pending}
      className="mt-1 h-12 w-full rounded-[10px] bg-[#B02700] px-6 text-[15px] font-semibold text-white transition-colors duration-150 ease-out hover:bg-[#8A1C00] focus-visible:border-transparent focus-visible:ring-4 focus-visible:ring-[#B02700]/25 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-[#6F1600] disabled:opacity-60 motion-reduce:transition-none"
    >
      {pending && (
        <Loader2
          className="size-4 motion-safe:animate-spin"
          aria-hidden="true"
        />
      )}
      <span>{pending ? pendingLabel : idleLabel}</span>
    </Button>
  )
}
