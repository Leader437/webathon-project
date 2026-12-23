import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { Role, User } from '@/types/api'

/** Current session user, or null when logged out. */
export function useMe() {
  return useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        const res = await http.get<{ user: User }>('/auth/me')
        return res.user
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 401) return null
        throw error
      }
    },
    staleTime: 5 * 60_000,
  })
}

export interface LoginInput {
  phone: string
  password: string
}

export interface RegisterInput extends LoginInput {
  fullName: string
  role: Role
  businessName?: string
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: LoginInput) => http.post<{ user: User }>('/auth/login', input),
    onSuccess: (res) => {
      qc.clear()
      qc.setQueryData(qk.me, res.user)
    },
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: RegisterInput) => http.post<{ user: User }>('/auth/register', input),
    onSuccess: (res) => {
      qc.clear()
      qc.setQueryData(qk.me, res.user)
    },
  })
}

/** Always succeeds: the API never says whether the number has an account. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: { phone: string }) => http.post<void>('/auth/forgot-password', input),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { token: string; password: string }) =>
      http.post<void>('/auth/reset-password', input),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => http.post<void>('/auth/logout'),
    onSettled: () => {
      qc.clear()
      qc.setQueryData(qk.me, null)
    },
  })
}
