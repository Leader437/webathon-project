import { Injectable } from '@nestjs/common';
import type { TruckType } from '@prisma/client';
import { config } from '../../config/env';
import { AppException, forbidden, notFound } from '../../common/errors';
import { routeDistanceKm } from '../../common/utils/geo';
import { PrismaService } from '../../prisma/prisma.service';
import { quote, suggestRate } from './pricing.calc';

interface Coord {
  latitude: unknown;
  longitude: unknown;
}

@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Estimated road distance through the given ordered city coordinates. */
  distanceKm(cities: Coord[]): number {
    return routeDistanceKm(
      cities.map((c) => ({
        latitude: Number(c.latitude),
        longitude: Number(c.longitude),
      })),
      config().roadDistanceFactor,
    );
  }

  async suggestRate(truckType: TruckType, stopCityIds: number[]) {
    const cities = await this.loadCitiesInOrder(stopCityIds);
    return suggestRate(this.distanceKm(cities), truckType);
  }

  async quoteForTrip(
    tripId: string,
    pickupCityId: number,
    dropCityId: number,
    weightKg: number,
    /** When set, the trip must belong to this carrier. */
    ownerId?: string,
  ) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { stops: { orderBy: { seq: 'asc' }, include: { city: true } } },
    });
    if (!trip) throw notFound('Trip');
    if (ownerId && trip.carrierId !== ownerId) throw forbidden();
    const p = trip.stops.find((s) => s.cityId === pickupCityId);
    const d = trip.stops.find((s) => s.cityId === dropCityId);
    if (!p || !d || p.seq >= d.seq) {
      throw new AppException(
        'VALIDATION_FAILED',
        'This truck does not pass through these cities in that order.',
        {
          fields: {
            dropCityId: ['must come after pickupCityId on the trip route'],
          },
        },
      );
    }
    const segment = trip.stops
      .filter((s) => s.seq >= p.seq && s.seq <= d.seq)
      .map((s) => s.city);
    return quote({
      distanceKm: this.distanceKm(segment),
      weightKg,
      ratePerKgPaisa: trip.ratePerKgPaisa,
    });
  }

  private async loadCitiesInOrder(ids: number[]) {
    const rows = await this.prisma.city.findMany({
      where: { id: { in: ids } },
    });
    const byId = new Map(rows.map((c) => [c.id, c]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length) {
      throw new AppException(
        'VALIDATION_FAILED',
        `Unknown city id(s): ${missing.join(', ')}`,
        {
          fields: { stopCityIds: ['contains unknown city ids'] },
        },
      );
    }
    return ids.map((id) => byId.get(id)!);
  }
}
