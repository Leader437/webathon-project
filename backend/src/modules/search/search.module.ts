import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module';
import { TripsModule } from '../trips/trips.module';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [PricingModule, TripsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
