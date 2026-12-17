import AuthShell from "../components/AuthShell"
import LoginForm from "../components/LoginForm"

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage your tickets, bookings, and saved events."
      footerPrompt="Don't have an account?"
      footerActionLabel="Create an account"
      footerActionTo="/register"
    >
      <LoginForm />
    </AuthShell>
  )
}
