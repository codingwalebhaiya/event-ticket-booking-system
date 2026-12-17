import RegisterForm from "../components/RegisterForm"

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div className="space-y-2">
        <p className="">title="Create an account"</p>
        <p className="">description="Join us and start discovering events."</p>
      </div>

      <RegisterForm />
    </main>
  )
}
