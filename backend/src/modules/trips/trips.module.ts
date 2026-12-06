import { Module } from '@nestjs/common';
import { TripHydrator } from './trip-hydrator.service';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  controllers: [TripsController],
  providers: [TripsService, TripHydrator],
  exports: [TripsService, TripHydrator],
})
export class TripsModule {}
