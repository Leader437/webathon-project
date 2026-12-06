import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import { EmptyToNull, Trim } from '../../common/dto-helpers';

export class UpdateProfileDto {
  @Trim()
  @IsOptional()
  @IsString()
  @Length(2, 100)
  fullName?: string;

  @EmptyToNull()
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(2, 120)
  businessName?: string | null;

  @EmptyToNull()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsEmail({}, { message: 'email must be a valid email address' })
  @Length(3, 254)
  email?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  homeCityId?: number | null;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, 72)
  currentPassword!: string;

  @IsString()
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, {
    message:
      'newPassword must be 8–72 characters with at least one letter and one digit',
  })
  newPassword!: string;
}
