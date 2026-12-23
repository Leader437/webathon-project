import type { AdminAction, AdminActionType } from './types'

export const ACTION_LABEL: Record<AdminActionType, string> = {
  USER_SUSPENDED: 'Suspended',
  USER_REACTIVATED: 'Reactivated',
  TRIP_CANCELLED: 'Trip cancelled',
  SHIPMENT_CANCELLED: 'Shipment cancelled',
  SHIPMENT_OTP_RESET: 'Code reset',
  PAYMENT_VERIFIED: 'Payment verified',
  PAYMENT_REJECTED: 'Payment rejected',
  CARRIER_VERIFIED: 'Carrier verified',
  VERIFICATION_REJECTED: 'Papers rejected',
  TICKET_RESOLVED: 'Report answered',
  PASSWORD_RESET_ISSUED: 'Password link made',
}

export const ACTION_TONE: Record<AdminActionType, string> = {
  USER_SUSPENDED: 'bg-chili-50 text-chili',
  USER_REACTIVATED: 'bg-success-50 text-success',
  TRIP_CANCELLED: 'bg-chili-50 text-chili',
  SHIPMENT_CANCELLED: 'bg-chili-50 text-chili',
  SHIPMENT_OTP_RESET: 'bg-marigold-50 text-marigold-ink',
  PAYMENT_VERIFIED: 'bg-success-50 text-success',
  PAYMENT_REJECTED: 'bg-chili-50 text-chili',
  CARRIER_VERIFIED: 'bg-success-50 text-success',
  VERIFICATION_REJECTED: 'bg-chili-50 text-chili',
  TICKET_RESOLVED: 'bg-success-50 text-success',
  PASSWORD_RESET_ISSUED: 'bg-marigold-50 text-marigold-ink',
}

export function targetLink(a: Pick<AdminAction, 'targetType' | 'targetId'>): string {
  if (a.targetType === 'PAYMENT') return '/admin/payments?tab=payments'
  const base = { USER: 'users', TRIP: 'trips', SHIPMENT: 'shipments' }[a.targetType]
  return `/admin/${base}/${a.targetId}`
}
