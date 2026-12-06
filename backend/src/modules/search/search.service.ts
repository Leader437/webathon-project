import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { validationFailed } from '../../common/errors';
import { TRIP_INCLUDE } from '../../common/mappers';
import {
  addDays,
  fromDateString,
  todayKarachi,
} from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { quote } from '../pricing/pricing.calc';
import { PricingService } from '../pricing/pricing.service';
import { TripHydrator } from '../trips/trip-hydrator.service';
import { SearchTripsQuery } from './search.dto';

interface MatchRow {
  id: string;
  pickup_stop_id: string;
  drop_stop_id: string;
  pickup_seq: number;
  drop_seq: number;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly hydrator: TripHydrator,
  ) {}

  async search(viewer: AuthUser, q: SearchTripsQuery) {
    if (q.originCityId === q.destinationCityId) {
      throw validationFailed(
        'destinationCityId',
        'Origin and destination must be different cities.',
      );
    }
    const flex = q.flexDays ?? 2;
    const today = todayKarachi();
    const fromStr = addDays(q.date, -flex);
    const from = fromDateString(fromStr < today ? today : fromStr);
    const to = fromDateString(addDays(q.date, flex));

    // Ordered-route match (SYSTEM_ARCHITECTURE.md §4.5) — parameterised.
    const matches = await this.prisma.$queryRaw<MatchRow[]>`
      SELECT t.id, a.id AS pickup_stop_id, b.id AS drop_stop_id, a.seq AS pickup_seq, b.seq AS drop_seq
        FROM trips t
        JOIN trip_stops a ON a.trip_id = t.id AND a.city_id = ${q.originCityId}
        JOIN trip_stops b ON b.trip_id = t.id AND b.city_id = ${q.destinationCityId}
       WHERE a.seq < b.seq
         AND t.status = 'OPEN'
         AND t.departure_date BETWEEN ${from}::date AND ${to}::date
         AND t.capacity_kg - t.booked_kg >= ${q.weightKg}
       LIMIT 100`;
    if (matches.length === 0) return [];

    const rows = await this.prisma.trip.findMany({
      where: { id: { in: matches.map((m) => m.id) } },
      include: TRIP_INCLUDE,
    });
    const trips = await this.hydrator.hydrate(rows, viewer);
    const rowById = new Map(rows.map((r) => [r.id, r]));
    const tripById = new Map(trips.map((t) => [t.id, t]));

    const results = matches.map((m) => {
      const row = rowById.get(m.id)!;
      const segment = row.stops
        .filter((s) => s.seq >= m.pickup_seq && s.seq <= m.drop_seq)
        .map((s) => s.city);
      return {
        trip: tripById.get(m.id)!,
        pickupStopId: m.pickup_stop_id,
        dropStopId: m.drop_stop_id,
        quote: quote({
          distanceKm: this.pricing.distanceKm(segment),
          weightKg: q.weightKg,
          ratePerKgPaisa: row.ratePerKgPaisa,
        }),
      };
    });

    const byDate = (a: (typeof results)[number], b: (typeof results)[number]) =>
      a.trip.departureDate.localeCompare(b.trip.departureDate);
    results.sort((a, b) =>
      (q.sort ?? 'price') === 'price'
        ? a.quote.freightPaisa - b.quote.freightPaisa || byDate(a, b)
        : byDate(a, b) || a.quote.freightPaisa - b.quote.freightPaisa,
    );
    return results;
  }
}
