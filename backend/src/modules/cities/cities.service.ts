import { Injectable } from '@nestjs/common';
import { CITY_SELECT, toCity } from '../../common/mappers';
import { haversineKm } from '../../common/utils/geo';
import { PrismaService } from '../../prisma/prisma.service';

/** Pakistan bounding box (same as the trip_check_ins CHECK constraint). */
export const PK_BBOX = { minLat: 23, maxLat: 38, minLng: 60, maxLng: 78 };

export const insidePakistan = (lat: number, lng: number) =>
  lat >= PK_BBOX.minLat &&
  lat <= PK_BBOX.maxLat &&
  lng >= PK_BBOX.minLng &&
  lng <= PK_BBOX.maxLng;

@Injectable()
export class CitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.city.findMany({
      select: CITY_SELECT,
      orderBy: { name: 'asc' },
    });
    return rows.map(toCity);
  }

  /** Nearest seeded city to a point (straight-line km, 1 decimal). Caller checks the bbox. */
  async nearest(latitude: number, longitude: number) {
    const cities = await this.list();
    let best = cities[0];
    let bestKm = Infinity;
    for (const c of cities) {
      const km = haversineKm({ latitude, longitude }, c);
      if (km < bestKm) {
        best = c;
        bestKm = km;
      }
    }
    return { city: best, distanceKm: Math.round(bestKm * 10) / 10 };
  }
}
