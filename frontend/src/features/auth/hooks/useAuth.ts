import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { LoginInput, RegisterInput } from "../schemas/auth.schema"
import {
  loginUser,
  logoutUser,
  registerUser,
  getCurrentUser,
} from "../api/auth.api"

// register mutation
export const useRegister = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: RegisterInput) => registerUser(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
    },
  })
}

export const useLogin = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: LoginInput) => loginUser(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
    },
  })
}

export const useLogout = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logoutUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
    },
  })
}

export const useCurrentUser = () => {
  return useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
  })
}
