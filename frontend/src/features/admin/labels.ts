import type { AdminAction, AdminActionType } from './types'

export const ACTION_LABEL: Record<AdminActionType, string> = {
  USER_SUSPENDED: 'Suspended',
  USER_REACTIVATED: 'Reactivated',
  TRIP_CANCELLED: 'Trip cancelled',
  SHIPMENT_CANCELLED: 'Shipment cancelled',
  SHIPMENT_OTP_RESET: 'Code reset',
  PAYMENT_VERIFIED: 'Payment verified',
  PAYMENT_REJECTED: 'Payment rejected',
}

export const ACTION_TONE: Record<AdminActionType, string> = {
  USER_SUSPENDED: 'bg-chili-50 text-chili',
  USER_REACTIVATED: 'bg-teal/15 text-cobalt',
  TRIP_CANCELLED: 'bg-chili-50 text-chili',
  SHIPMENT_CANCELLED: 'bg-chili-50 text-chili',
  SHIPMENT_OTP_RESET: 'bg-marigold-50 text-[#7a5a1e]',
  PAYMENT_VERIFIED: 'bg-teal/15 text-cobalt',
  PAYMENT_REJECTED: 'bg-chili-50 text-chili',
}

export function targetLink(a: Pick<AdminAction, 'targetType' | 'targetId'>): string {
  if (a.targetType === 'PAYMENT') return '/admin/payments?tab=payments'
  const base = { USER: 'users', TRIP: 'trips', SHIPMENT: 'shipments' }[a.targetType]
  return `/admin/${base}/${a.targetId}`
}
