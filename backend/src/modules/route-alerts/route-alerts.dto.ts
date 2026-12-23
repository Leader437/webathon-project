import { IsDateString, IsInt, Matches, Max, Min } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CreateRouteAlertDto {
  @IsInt()
  @Min(1)
  originCityId!: number;

  @IsInt()
  @Min(1)
  destinationCityId!: number;

  @IsInt()
  @Min(1)
  @Max(60000)
  weightKg!: number;

  @IsDateString({ strict: true }, { message: 'dateFrom must be YYYY-MM-DD' })
  @Matches(DATE, { message: 'dateFrom must be YYYY-MM-DD' })
  dateFrom!: string;

  @IsDateString({ strict: true }, { message: 'dateTo must be YYYY-MM-DD' })
  @Matches(DATE, { message: 'dateTo must be YYYY-MM-DD' })
  dateTo!: string;
}
