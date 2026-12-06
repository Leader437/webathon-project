import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { qk } from '@/lib/queryKeys'
import type { CarrierPayment, PaymentMethod, PaymentSummary } from '@/types/api'

export function usePaymentSummary() {
  return useQuery({
    queryKey: qk.payments,
    queryFn: () => http.get<PaymentSummary>('/payments/summary'),
    refetchInterval: 60_000,
  })
}

export interface PaymentInput {
  amountPaisa: number
  method: PaymentMethod
  transactionRef: string
  screenshot: Blob
}

export function useSubmitPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: PaymentInput) => {
      const form = new FormData()
      form.append('amountPaisa', String(v.amountPaisa))
      form.append('method', v.method)
      form.append('transactionRef', v.transactionRef)
      form.append('screenshot', v.screenshot, 'screenshot.jpg')
      return http.post<CarrierPayment>('/payments', form)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.payments }),
  })
}

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  EASYPAISA: 'Easypaisa',
  JAZZCASH: 'JazzCash',
}
