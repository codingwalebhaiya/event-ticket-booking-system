import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { isAxiosError } from "axios"
import { FieldGroup } from "@/components/ui/field"
import { useRegister } from "../hooks/useAuth"
import { registerSchema, type RegisterInput } from "../schemas/auth.schema"
import {
  AuthErrorAlert,
  AuthPasswordField,
  AuthSubmitButton,
  AuthTextField,
} from "./AuthFields"

export default function RegisterForm() {
  const navigate = useNavigate()
  const registerMutation = useRegister()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  })

  const onSubmit = (values: RegisterInput) => {
    registerMutation.mutate(values, {
      onSuccess: () => navigate("/"),
    })
  }

  const errorMessage = registerMutation.isError
    ? isAxiosError<{ message?: string }>(registerMutation.error)
      ? (registerMutation.error.response?.data?.message ??
        "Unable to create your account. Try again.")
      : (registerMutation.error?.message ?? "Unable to create your account.")
    : undefined

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-4">
        <AuthErrorAlert message={errorMessage} />

        <AuthTextField
          id="register-full-name"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Alex Rivera"
          error={errors.fullName?.message}
          registration={register("fullName")}
        />

        <AuthTextField
          id="register-email"
          label="Email address"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="alex.rivera@example.com"
          error={errors.email?.message}
          registration={register("email")}
        />

        <AuthPasswordField
          id="register-password"
          label="Password"
          autoComplete="new-password"
          placeholder="At least 6 characters"
          hint="Use at least 6 characters."
          error={errors.password?.message}
          registration={register("password")}
        />

        <AuthSubmitButton
          pending={registerMutation.isPending}
          idleLabel="Create account"
          pendingLabel="Creating account..."
        />
      </FieldGroup>
    </form>
  )
}
