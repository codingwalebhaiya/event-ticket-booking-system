import { create } from "zustand"

export type UserRole = "USER" | "ADMIN"

interface AuthUser {
  id: string
  username: string
  email: string
  role: UserRole
}

interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean
  setUser(user: AuthUser): void
  logout(): void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  setUser: (user) => set({ user, isAuthenticated: true }),
  logout: () => set({ user: null, isAuthenticated: false }),
}))
