import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { RouteAlertsController } from './route-alerts.controller';
import { RouteAlertsService } from './route-alerts.service';

@Module({
  imports: [NotificationsModule],
  controllers: [RouteAlertsController],
  providers: [RouteAlertsService],
  exports: [RouteAlertsService],
})
export class RouteAlertsModule {}
