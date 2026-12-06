import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export class SearchTripsQuery {
  @Type(() => Number)
  @IsInt()
  originCityId!: number;

  @Type(() => Number)
  @IsInt()
  destinationCityId!: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60000)
  weightKg!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(7)
  flexDays?: number;

  @IsOptional()
  @IsIn(['price', 'date'])
  sort?: 'price' | 'date';
}
