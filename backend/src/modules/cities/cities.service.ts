import { Injectable } from '@nestjs/common';
import { CITY_SELECT, toCity } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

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
}
