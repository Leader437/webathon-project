import { Prisma, ShipmentStatus } from '@prisma/client';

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
): Promise<{ id: string; weightKg: number }[]> {
  const affected = await tx.shipment.findMany({
    where: { tripId, status: from },
    select: { id: true, weightKg: true },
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
