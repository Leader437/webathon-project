import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { RouteAlertsModule } from '../route-alerts/route-alerts.module';
import { TripHydrator } from './trip-hydrator.service';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  imports: [NotificationsModule, RouteAlertsModule],
  controllers: [TripsController],
  providers: [TripsService, TripHydrator],
  exports: [TripsService, TripHydrator],
})
export class TripsModule {}
