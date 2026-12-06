import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module';
import {
  DirectBookingsController,
  ShipmentsController,
} from './shipments.controller';
import { ShipmentsService } from './shipments.service';

@Module({
  imports: [PricingModule],
  controllers: [ShipmentsController, DirectBookingsController],
  providers: [ShipmentsService],
  exports: [ShipmentsService],
})
export class ShipmentsModule {}
