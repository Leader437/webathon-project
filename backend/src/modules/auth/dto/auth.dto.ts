import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import {
  EmptyToUndefined,
  PHONE_PATTERN,
  StripPhone,
  Trim,
} from '../../../common/dto-helpers';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export class RegisterDto {
  @Trim()
  @IsString()
  @Length(2, 100)
  fullName!: string;

  @StripPhone()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  phone!: string;

  @IsString()
  @Matches(PASSWORD_RULE, {
    message:
      'password must be 8–72 characters with at least one letter and one digit',
  })
  password!: string;

  @IsIn(['SHIPPER', 'CARRIER'], { message: 'role must be SHIPPER or CARRIER' })
  role!: 'SHIPPER' | 'CARRIER';

  @EmptyToUndefined()
  @IsOptional()
  @IsString()
  @Length(2, 120)
  businessName?: string;
}

export class ForgotPasswordDto {
  @StripPhone()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  phone!: string;
}

export class ResetPasswordDto {
  @IsString()
  @Length(20, 100)
  token!: string;

  @IsString()
  @Matches(PASSWORD_RULE, {
    message:
      'password must be 8–72 characters with at least one letter and one digit',
  })
  password!: string;
}

export class LoginDto {
  @StripPhone()
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone must look like 03XXXXXXXXX or +923XXXXXXXXX',
  })
  phone!: string;

  @IsString()
  @Length(1, 72)
  password!: string;
}
