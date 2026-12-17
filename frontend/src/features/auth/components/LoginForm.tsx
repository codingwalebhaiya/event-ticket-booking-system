import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { isAxiosError } from "axios"
import { FieldGroup } from "@/components/ui/field"
import { useLogin } from "../hooks/useAuth"
import { loginSchema, type LoginInput } from "../schemas/auth.schema"
import {
  AuthErrorAlert,
  AuthPasswordField,
  AuthSubmitButton,
  AuthTextField,
} from "./AuthFields"

export default function LoginForm() {
  const navigate = useNavigate()
  const loginMutation = useLogin()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const onSubmit = (values: LoginInput) => {
    loginMutation.mutate(values, {
      onSuccess: () => navigate("/"),
    })
  }

  const errorMessage = loginMutation.isError
    ? isAxiosError<{ message?: string }>(loginMutation.error)
      ? (loginMutation.error.response?.data?.message ??
        "Unable to sign in. Check your email and password.")
      : (loginMutation.error?.message ?? "Unable to sign in.")
    : undefined

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup className="gap-4">
        <AuthErrorAlert message={errorMessage} />

        <AuthTextField
          id="login-email"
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
          id="login-password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          registration={register("password")}
        />

        <AuthSubmitButton
          pending={loginMutation.isPending}
          idleLabel="Sign in"
          pendingLabel="Signing in..."
        />
      </FieldGroup>
    </form>
  )
}
