import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PricingModule } from '../pricing/pricing.module';
import {
  DirectBookingsController,
  ShipmentsController,
} from './shipments.controller';
import { ShipmentsService } from './shipments.service';

@Module({
  imports: [PricingModule, NotificationsModule],
  controllers: [ShipmentsController, DirectBookingsController],
  providers: [ShipmentsService],
  exports: [ShipmentsService],
})
export class ShipmentsModule {}
