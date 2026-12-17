import { useAuthStore } from "@/stores/auth.store"

function Navbar() {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)

  return (
    <nav>
      <span>Welcome, {user?.username}</span>

      {user && user?.role === "ADMIN" && (
        <button
          className="cursor-pointer rounded-md border border-gray-300 px-4 py-2"
          onClick={() => (window.location.href = "/create-event")}
        >
          Create Event
        </button>
      )}

      <button
        className="cursor-pointer rounded-md border border-gray-300 px-4 py-2 text-red-500 hover:text-red-600"
        onClick={logout}
      >
        Logout
      </button>
    </nav>
  )
}

export default Navbar
