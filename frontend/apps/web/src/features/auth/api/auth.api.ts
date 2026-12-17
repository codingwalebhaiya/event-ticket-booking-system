import { api } from "../../../api/axios"
import type { LoginInput, RegisterInput } from "../schemas/auth.schema"
import type { AuthResponse, MessageResponse } from "../types/auth.types"

// Register user
export const registerUser = async (
  payload: RegisterInput
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/register", payload)

  return response.data
}

// Login user
export const loginUser = async (payload: LoginInput): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/login", payload)

  return response.data
}

// Logout user
export const logoutUser = async (): Promise<MessageResponse> => {
  const response = await api.post<MessageResponse>("/auth/logout")

  return response.data
}

// Get current authenticated user
export const getCurrentUser = async (): Promise<AuthResponse> => {
  const response = await api.get<AuthResponse>("/auth/me")

  return response.data
}

// Refresh access token
export const refreshAccessToken = async (): Promise<MessageResponse> => {
  const response = await api.post<MessageResponse>("/auth/refresh")

  return response.data
}
