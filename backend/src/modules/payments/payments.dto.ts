import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Trim } from '../../common/dto-helpers';
import { PageQuery } from '../admin/admin.dto';

export const PAYMENT_METHODS = ['EASYPAISA', 'JAZZCASH'] as const;
export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number];

/** Multipart fields that come with the screenshot. */
export class SubmitPaymentDto {
  @Type(() => Number)
  @IsInt({ message: 'amountPaisa must be a whole number of paisa' })
  @Min(100, { message: 'Pay at least Rs 1' })
  @Max(1_000_000_000)
  amountPaisa!: number;

  @IsIn(PAYMENT_METHODS)
  method!: PaymentMethodValue;

  /** The TID / transaction ID shown in the Easypaisa or JazzCash receipt. */
  @Trim()
  @IsString()
  @Matches(/^[A-Za-z0-9-]{6,40}$/, {
    message:
      'Enter the transaction ID from your receipt (6–40 letters or digits)',
  })
  transactionRef!: string;
}

export class AdminPaymentsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['PENDING', 'VERIFIED', 'REJECTED'])
  status?: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export class AdminDuesQuery extends PageQuery {
  /** owing = balance above zero. */
  @IsOptional()
  @IsIn(['owing', 'all'])
  show?: 'owing' | 'all';
}

export class VerifyPaymentDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(0, 300)
  note?: string;
}

export class RejectPaymentDto {
  @Trim()
  @IsString()
  @Length(3, 300)
  reason!: string;
}
