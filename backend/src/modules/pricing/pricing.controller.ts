import { Controller, Get, Query } from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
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

  /** Shippers price a booking; carriers price space they book for a customer on their own trip. */
  @Get('quote')
  @Roles('SHIPPER', 'CARRIER')
  quote(@Query() q: QuoteQuery, @CurrentUser() user: AuthUser) {
    return this.pricing.quoteForTrip(
      q.tripId,
      q.pickupCityId,
      q.dropCityId,
      q.weightKg,
      user.role === 'CARRIER' ? user.id : undefined,
    );
  }
}
