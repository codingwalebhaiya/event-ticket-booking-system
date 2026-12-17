export type UserRole = "USER" | "ADMIN"

export interface User {
  id: string
  fullName: string
  email: string
  role: UserRole
  createdAt?: string
  updatedAt?: string
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

export type AuthResponse = ApiResponse<User>
export interface MessageResponse {
  success: boolean
  message: string
}
