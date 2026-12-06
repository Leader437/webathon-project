import { Module } from '@nestjs/common';
import { TripsModule } from '../trips/trips.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TripsModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
