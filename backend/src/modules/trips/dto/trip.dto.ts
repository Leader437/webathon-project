import { TruckType } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  EmptyToNull,
  EmptyToUndefined,
  PHONE_PATTERN,
  StripPhone,
  Trim,
} from '../../../common/dto-helpers';

export class CreateTripDto {
  @IsEnum(TruckType)
  truckType!: TruckType;

  @Trim()
  @IsString()
  @Matches(/^[A-Za-z0-9\- ]{3,20}$/, {
    message: 'truckRegNo must be 3–20 letters, digits, dashes or spaces',
  })
  truckRegNo!: string;

  @IsInt()
  @Min(100)
  @Max(60000)
  capacityKg!: number;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(8)
  @ArrayUnique({ message: 'stopCityIds must not repeat a city' })
  @IsInt({ each: true })
  stopCityIds!: number[];

  @IsDateString(
    { strict: true },
    { message: 'departureDate must be YYYY-MM-DD' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'departureDate must be YYYY-MM-DD',
  })
  departureDate!: string;

  @IsInt()
  @Min(100)
  @Max(100000)
  ratePerKgPaisa!: number;

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(2, 100)
  driverName?: string;

  @EmptyToUndefined()
  @StripPhone()
  @IsOptional()
  @Matches(PHONE_PATTERN, {
    message: 'driverPhone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  driverPhone?: string;

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  notes?: string;
}

export class CancelTripDto {
  @Trim()
  @IsString()
  @Length(2, 300)
  reason!: string;
}

export class StatusQuery {
  @IsOptional()
  @IsString()
  status?: string;
}

/** PATCH /trips/:id — every field optional; send null or "" to clear driver/notes. */
export class UpdateTripDto {
  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(60000)
  capacityKg?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(100000)
  ratePerKgPaisa?: number;

  @IsOptional()
  @IsDateString(
    { strict: true },
    { message: 'departureDate must be YYYY-MM-DD' },
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'departureDate must be YYYY-MM-DD',
  })
  departureDate?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(8)
  @ArrayUnique({ message: 'stopCityIds must not repeat a city' })
  @IsInt({ each: true })
  stopCityIds?: number[];

  @EmptyToNull()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(2, 100)
  driverName?: string | null;

  @EmptyToNull()
  @StripPhone()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PHONE_PATTERN, {
    message: 'driverPhone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  driverPhone?: string | null;

  @EmptyToNull()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(1, 500)
  notes?: string | null;
}
