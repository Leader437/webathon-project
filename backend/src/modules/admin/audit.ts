import { Prisma } from '@prisma/client';

export type AdminActionType =
  | 'USER_SUSPENDED'
  | 'USER_REACTIVATED'
  | 'TRIP_CANCELLED'
  | 'SHIPMENT_CANCELLED'
  | 'SHIPMENT_OTP_RESET'
  | 'PAYMENT_VERIFIED'
  | 'PAYMENT_REJECTED'
  | 'CARRIER_VERIFIED'
  | 'VERIFICATION_REJECTED'
  | 'TICKET_RESOLVED'
  | 'PASSWORD_RESET_ISSUED';

export type AdminTargetType = 'USER' | 'TRIP' | 'SHIPMENT' | 'PAYMENT';

type Db = Pick<Prisma.TransactionClient, 'adminAction'>;

/** Writes one audit row. Call inside the same transaction as the change when there is one. */
export function recordAdminAction(
  db: Db,
  adminId: string,
  action: AdminActionType,
  targetType: AdminTargetType,
  targetId: string,
  reason?: string | null,
) {
  return db.adminAction.create({
    data: {
      adminId,
      action,
      targetType,
      targetId,
      reason: reason ?? null,
    },
  });
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function pageArgs(q: { page?: number; pageSize?: number }) {
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
