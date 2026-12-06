import { Module } from '@nestjs/common';
import { DeliveryModule } from '../delivery/delivery.module';
import { CheckInsController, TrackingController } from './tracking.controller';
import { TrackingService } from './tracking.service';

@Module({
  imports: [DeliveryModule],
  controllers: [CheckInsController, TrackingController],
  providers: [TrackingService],
})
export class TrackingModule {}
