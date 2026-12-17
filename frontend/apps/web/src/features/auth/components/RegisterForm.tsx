import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link, useNavigate } from "react-router-dom"
import { isAxiosError } from "axios"
import { useRegister } from "../hooks/useAuth"
import { registerSchema, type RegisterInput } from "../schemas/auth.schema"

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

  const errorMessage = isAxiosError<{ message?: string }>(
    registerMutation.error
  )
    ? (registerMutation.error.response?.data?.message ?? "Registration failed.")
    : registerMutation.error?.message

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* fullName */}
      <p className="flex flex-col gap-2">
        <label htmlFor="fullName">Full Name</label>
        <input
          type="text"
          id="fullName"
          {...register("fullName")}
          className="rounded-lg border border-gray-300 px-4 py-2"
        />
        {errors.fullName && (
          <span className="text-red-500">{errors.fullName.message}</span>
        )}
      </p>
      {/* email */}
      <p className="flex flex-col gap-2">
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          {...register("email")}
          className="rounded-lg border border-gray-300 px-4 py-2"
        />
        {errors.email && (
          <span className="text-red-500">{errors.email.message}</span>
        )}
      </p>
      {/* password */}
      <p className="flex flex-col gap-2">
        <label htmlFor="password">Password</label>
        <input
          type="password"
          id="password"
          {...register("password")}
          className="rounded-lg border border-gray-300 px-4 py-2"
        />
        {errors.password && (
          <span className="text-red-500">{errors.password.message}</span>
        )}
      </p>

      {registerMutation.isError && (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={registerMutation.isPending}
        className="w-full rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50"
      >
        {registerMutation.isPending ? "Creating account..." : "Create Account"}
      </button>

      <p className="text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold underline">
          Login
        </Link>
      </p>
    </form>
  )
}
