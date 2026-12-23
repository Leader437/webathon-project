import { Module } from '@nestjs/common';
import { DeliveryModule } from '../delivery/delivery.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CheckInsController, TrackingController } from './tracking.controller';
import { TrackingService } from './tracking.service';

@Module({
  imports: [DeliveryModule, NotificationsModule],
  controllers: [CheckInsController, TrackingController],
  providers: [TrackingService],
})
export class TrackingModule {}
