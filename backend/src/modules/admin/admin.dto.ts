import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { EmptyToUndefined, Trim } from '../../common/dto-helpers';

export const OVERVIEW_RANGES = [7, 30, 90] as const;
export type OverviewRange = (typeof OVERVIEW_RANGES)[number];

export class OverviewQuery {
  @IsOptional()
  @Type(() => Number)
  @IsIn(OVERVIEW_RANGES, { message: 'days must be 7, 30 or 90' })
  days?: OverviewRange;
}

/** page is 1-based; pageSize defaults to 20 and is capped at 100. */
export class PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  /** Free-text search; meaning depends on the list (name, phone, reference…). */
  @Trim()
  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(1, 60)
  q?: string;
}

export class AdminUsersQuery extends PageQuery {
  @IsOptional()
  @IsIn(['SHIPPER', 'CARRIER', 'ADMIN'])
  role?: 'SHIPPER' | 'CARRIER' | 'ADMIN';

  @IsOptional()
  @IsIn(['active', 'suspended'])
  status?: 'active' | 'suspended';
}

export class AdminTripsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
  status?: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}

export class AdminShipmentsQuery extends PageQuery {
  @IsOptional()
  @IsIn([
    'REQUESTED',
    'ACCEPTED',
    'REJECTED',
    'CANCELLED',
    'EXPIRED',
    'PICKED_UP',
    'IN_TRANSIT',
    'DELIVERED',
  ])
  status?:
    | 'REQUESTED'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'EXPIRED'
    | 'PICKED_UP'
    | 'IN_TRANSIT'
    | 'DELIVERED';

  /** Only shipments whose delivery code is locked after 5 wrong attempts. */
  @IsOptional()
  @IsIn(['true', 'false'])
  otpLocked?: 'true' | 'false';
}

export class AdminAuditQuery extends PageQuery {
  @IsOptional()
  @IsIn(['USER', 'TRIP', 'SHIPMENT', 'PAYMENT'])
  targetType?: 'USER' | 'TRIP' | 'SHIPMENT' | 'PAYMENT';
}

export class ReasonDto {
  @Trim()
  @IsString()
  @Length(3, 300)
  reason!: string;
}

export class SetUserStatusDto extends ReasonDto {
  @IsBoolean()
  isActive!: boolean;
}
