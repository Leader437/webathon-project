import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { QuoteQuery, SuggestRateQuery } from './pricing.dto';
import { PricingService } from './pricing.service';

@Controller('pricing')
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Get('suggest-rate')
  @Roles('CARRIER')
  suggest(@Query() q: SuggestRateQuery) {
    return this.pricing.suggestRate(q.truckType, q.stopCityIds);
  }

  @Get('quote')
  @Roles('SHIPPER')
  quote(@Query() q: QuoteQuery) {
    return this.pricing.quoteForTrip(
      q.tripId,
      q.pickupCityId,
      q.dropCityId,
      q.weightKg,
    );
  }
}
