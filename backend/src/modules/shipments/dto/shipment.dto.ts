import { GoodsCategory } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  EmptyToUndefined,
  PHONE_PATTERN,
  StripPhone,
  Trim,
} from '../../../common/dto-helpers';

/** Fields shared by a shipper's request and a carrier's direct booking. */
export class ShipmentDetailsDto {
  @IsInt()
  pickupCityId!: number;

  @IsInt()
  dropCityId!: number;

  @IsInt()
  @Min(1)
  @Max(60000)
  weightKg!: number;

  @IsEnum(GoodsCategory)
  goodsCategory!: GoodsCategory;

  @Trim()
  @IsString()
  @Length(2, 200)
  goodsDescription!: string;

  @Trim()
  @IsString()
  @Length(2, 200)
  pickupAddress!: string;

  @Trim()
  @IsString()
  @Length(2, 200)
  dropAddress!: string;

  @Trim()
  @IsString()
  @Length(2, 100)
  receiverName!: string;

  @StripPhone()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'receiverPhone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  receiverPhone!: string;

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  notes?: string;
}

export class CreateShipmentDto extends ShipmentDetailsDto {
  @IsUUID()
  tripId!: string;
}

/** Carrier books space on their own trip for a customer who is not on WapsiLoad. */
export class DirectBookingDto extends ShipmentDetailsDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  partyName!: string;

  @StripPhone()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'partyPhone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  partyPhone!: string;
}

export class FreightReceivedDto {
  @IsBoolean()
  received!: boolean;
}

export class ReasonDto {
  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(1, 300)
  reason?: string;
}
