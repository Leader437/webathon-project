import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { EmptyToUndefined } from '../../common/dto-helpers';
import { ReviewsService } from './reviews.service';

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(2, 500)
  comment?: string;
}

@Controller('shipments/:id/review')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** One review per side, after delivery. Reviews cannot be edited. */
  @Post()
  @Roles('SHIPPER', 'CARRIER')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(id, user, dto.rating, dto.comment);
  }
}
