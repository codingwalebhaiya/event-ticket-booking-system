import AuthShell from "../components/AuthShell"
import RegisterForm from "../components/RegisterForm"

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      description="Join Evently to book tickets, save upcoming events, and manage your passes."
      footerPrompt="Already have an account?"
      footerActionLabel="Sign in"
      footerActionTo="/login"
    >
      <RegisterForm />
    </AuthShell>
  )
}
