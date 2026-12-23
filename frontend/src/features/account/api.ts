import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { User, VerificationState } from '@/types/api'

export interface ProfileInput {
  fullName?: string
  businessName?: string | null
  email?: string | null
  homeCityId?: number | null
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ProfileInput) => http.patch<{ user: User }>('/users/me', input),
    onSuccess: (res) => qc.setQueryData(qk.me, res.user),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      http.patch<void>('/users/me/password', input),
  })
}

export function useVerification(enabled = true) {
  return useQuery({
    queryKey: qk.verification,
    queryFn: () => http.get<VerificationState>('/verification'),
    enabled,
  })
}

export function useSubmitVerification() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cnic, vehicle }: { cnic: Blob; vehicle: Blob }) => {
      const form = new FormData()
      form.append('cnic', cnic, 'cnic.jpg')
      form.append('vehicle', vehicle, 'vehicle.jpg')
      return http.post<VerificationState>('/verification', form)
    },
    onSuccess: (state) => qc.setQueryData(qk.verification, state),
  })
}
