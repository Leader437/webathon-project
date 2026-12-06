import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { TRIP_INCLUDE, TripDto, TripRow, toTrip } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

/** Turns trip rows into contract `Trip` objects (adds completedTrips and pendingKg). */
@Injectable()
export class TripHydrator {
  constructor(private readonly prisma: PrismaService) {}

  async hydrate(rows: TripRow[], viewer: AuthUser | null): Promise<TripDto[]> {
    if (rows.length === 0) return [];
    const carrierIds = [...new Set(rows.map((t) => t.carrierId))];
    const ownTripIds = rows
      .filter((t) => t.carrierId === viewer?.id)
      .map((t) => t.id);

    const [completed, pending] = await Promise.all([
      this.prisma.trip.groupBy({
        by: ['carrierId'],
        where: { carrierId: { in: carrierIds }, status: 'COMPLETED' },
        _count: { _all: true },
      }),
      ownTripIds.length
        ? this.prisma.shipment.groupBy({
            by: ['tripId'],
            where: { tripId: { in: ownTripIds }, status: 'REQUESTED' },
            _sum: { weightKg: true },
          })
        : Promise.resolve(
            [] as { tripId: string; _sum: { weightKg: number | null } }[],
          ),
    ]);
    const completedBy = new Map(
      completed.map((c) => [c.carrierId, c._count._all]),
    );
    const pendingBy = new Map(
      pending.map((p) => [p.tripId, p._sum.weightKg ?? 0]),
    );

    return rows.map((t) =>
      toTrip(t, viewer, {
        completedTrips: completedBy.get(t.carrierId) ?? 0,
        pendingKg: pendingBy.get(t.id) ?? 0,
      }),
    );
  }

  async one(id: string, viewer: AuthUser | null): Promise<TripDto | null> {
    const row = await this.prisma.trip.findUnique({
      where: { id },
      include: TRIP_INCLUDE,
    });
    if (!row) return null;
    return (await this.hydrate([row], viewer))[0];
  }
}
