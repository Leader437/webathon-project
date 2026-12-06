import { Controller, Get, Query } from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SearchTripsQuery } from './search.dto';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get('trips')
  @Roles('SHIPPER')
  trips(@CurrentUser() user: AuthUser, @Query() q: SearchTripsQuery) {
    return this.search.search(user, q);
  }
}
