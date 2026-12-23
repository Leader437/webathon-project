import { Prisma, ShipmentStatus } from '@prisma/client';
import type {
  NotificationInput,
  NotificationKind,
} from '../notifications/notifications.service';

export interface AffectedShipment {
  id: string;
  weightKg: number;
  /** Null for a direct booking: there is no account to alert. */
  shipperId: string | null;
  referenceCode: string;
  pickupStop: { city: { name: string } };
  dropStop: { city: { name: string } };
}

/** "Multan to Karachi" */
export const laneOf = (s: {
  pickupStop: { city: { name: string } };
  dropStop: { city: { name: string } };
}) => `${s.pickupStop.city.name} to ${s.dropStop.city.name}`;

/** One alert per affected shipment that has a shipper account. */
export function shipperAlerts(
  affected: AffectedShipment[],
  kind: NotificationKind,
  text: (s: AffectedShipment) => { title: string; body: string },
): NotificationInput[] {
  return affected.flatMap((s) =>
    s.shipperId
      ? [
          {
            userId: s.shipperId,
            shipmentId: s.id,
            kind,
            link: `/app/shipments/${s.id}`,
            ...text(s),
          },
        ]
      : [],
  );
}

/**
 * Moves every shipment of a trip in `from` to `to`, writing one event per
 * shipment. Runs inside the caller's transaction.
 */
export async function bulkTransition(
  tx: Prisma.TransactionClient,
  tripId: string,
  from: ShipmentStatus,
  to: ShipmentStatus,
  actorId: string | null,
  note: string | null,
  data: Prisma.ShipmentUpdateManyMutationInput,
): Promise<AffectedShipment[]> {
  // Lock first, so a shipment that changes at this moment is not reported as moved.
  await tx.$queryRaw`
    SELECT id FROM shipments
     WHERE trip_id = ${tripId}::uuid AND status = ${from}::"ShipmentStatus"
     ORDER BY id FOR UPDATE`;
  const affected = await tx.shipment.findMany({
    where: { tripId, status: from },
    select: {
      id: true,
      weightKg: true,
      shipperId: true,
      referenceCode: true,
      pickupStop: { select: { city: { select: { name: true } } } },
      dropStop: { select: { city: { select: { name: true } } } },
    },
  });
  if (affected.length === 0) return [];
  const ids = affected.map((s) => s.id);
  await tx.shipment.updateMany({
    where: { id: { in: ids }, status: from },
    data: { ...data, status: to },
  });
  await tx.shipmentEvent.createMany({
    data: ids.map((shipmentId) => ({
      shipmentId,
      fromStatus: from,
      toStatus: to,
      actorId,
      note,
    })),
  });
  return affected;
}
