import { Controller, Get, Header, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';
import { Public } from '../../common/decorators/public.decorator';
import { validationFailed } from '../../common/errors';
import { CitiesService, insidePakistan } from './cities.service';

class NearestQuery {
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;
}

@Controller('cities')
export class CitiesController {
  constructor(private readonly cities: CitiesService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=3600')
  list() {
    return this.cities.list();
  }

  /** Used for geolocation-assisted check-ins. Any logged-in user. */
  @Get('nearest')
  nearest(@Query() q: NearestQuery) {
    if (!insidePakistan(q.lat, q.lng)) {
      throw validationFailed('lat', 'Location is outside Pakistan.');
    }
    return this.cities.nearest(q.lat, q.lng);
  }
}
