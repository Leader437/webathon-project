import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEnum,
  IsInt,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { TruckType } from '@prisma/client';

export class SuggestRateQuery {
  @IsEnum(TruckType)
  truckType!: TruckType;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value.split(',').filter(Boolean).map(Number)
      : value,
  )
  @ArrayMinSize(2)
  @ArrayMaxSize(8)
  @IsInt({ each: true })
  stopCityIds!: number[];
}

export class QuoteQuery {
  @IsUUID()
  tripId!: string;

  @Type(() => Number)
  @IsInt()
  pickupCityId!: number;

  @Type(() => Number)
  @IsInt()
  dropCityId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60000)
  weightKg!: number;
}
