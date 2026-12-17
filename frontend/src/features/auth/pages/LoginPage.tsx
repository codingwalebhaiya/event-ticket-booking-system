import LoginForm from "../components/LoginForm"

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div className="space-y-2">
        <p className="">Login to your account</p>
        <p className="">
          Welcome back! Please enter your details to access your account.
        </p>
      </div>

      <LoginForm />
    </main>
  )
}
