import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  forbidden,
  invalidState,
  notFound,
  validationFailed,
} from '../../common/errors';
import { otpCode, safeEqual } from '../../common/utils/codes';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { ShipmentsService } from '../shipments/shipments.service';

export const MAX_OTP_ATTEMPTS = 5;
type AllowedMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

/** Checks the real file signature, not just the client-declared type. */
export function sniffImage(buf: Buffer): AllowedMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'image/png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  )
    return 'image/webp';
  return null;
}

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shipments: ShipmentsService,
  ) {}

  /** PICKED_UP/IN_TRANSIT → DELIVERED after OTP + photo; auto-completes the trip when nothing is left. */
  async deliver(
    id: string,
    carrier: AuthUser,
    otp: string,
    photo: UploadedPhoto | undefined,
  ) {
    const s = await this.shipments.loadForCarrier(id, carrier);
    if (s.status !== 'PICKED_UP' && s.status !== 'IN_TRANSIT') {
      throw invalidState(
        'Only a picked-up or in-transit shipment can be delivered.',
      );
    }
    if (s.otpFailedAttempts >= MAX_OTP_ATTEMPTS) {
      throw new AppException(
        'OTP_LOCKED',
        'Too many wrong codes. Delivery is locked for this shipment.',
      );
    }

    if (!photo)
      throw validationFailed('photo', 'A delivery photo is required.');
    if (photo.size > config().maxUploadBytes)
      throw validationFailed('photo', 'Photo must be 1 MB or smaller.');
    const mime = sniffImage(photo.buffer);
    if (!mime)
      throw validationFailed(
        'photo',
        'Photo must be a JPEG, PNG or WebP image.',
      );

    if (!s.otpCode || !safeEqual(otp, s.otpCode)) {
      // Conditional increment: concurrent wrong guesses can never push the counter past the limit.
      const bumped = await this.prisma.shipment.updateMany({
        where: { id, otpFailedAttempts: { lt: MAX_OTP_ATTEMPTS } },
        data: { otpFailedAttempts: { increment: 1 } },
      });
      if (bumped.count === 0) {
        throw new AppException(
          'OTP_LOCKED',
          'Too many wrong codes. Delivery is locked for this shipment.',
        );
      }
      const updated = await this.prisma.shipment.findUniqueOrThrow({
        where: { id },
        select: { otpFailedAttempts: true },
      });
      const attemptsLeft = Math.max(
        0,
        MAX_OTP_ATTEMPTS - updated.otpFailedAttempts,
      );
      throw new AppException(
        'OTP_INCORRECT',
        `Incorrect delivery code. ${attemptsLeft} attempt(s) left.`,
        { attemptsLeft },
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await this.shipments.transition(
        tx,
        id,
        ['PICKED_UP', 'IN_TRANSIT'],
        'DELIVERED',
        carrier.id,
        {
          deliveredAt: new Date(),
          otpCode: null,
        },
      );
      await tx.deliveryProof.create({
        data: {
          shipmentId: id,
          photo: new Uint8Array(photo.buffer),
          mimeType: mime,
          sizeBytes: photo.size,
          uploadedById: carrier.id,
        },
      });
      const remaining = await tx.shipment.count({
        where: {
          tripId: s.tripId,
          status: { in: ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'] },
        },
      });
      if (remaining === 0) {
        await tx.trip.updateMany({
          where: { id: s.tripId, status: 'IN_PROGRESS' },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
      }
    });
    return this.shipments.view(id, carrier);
  }

  /**
   * Shipper issues a fresh delivery code (e.g. after the 5-attempt lock or if the
   * code leaked). Resets the attempt counter. Conditional on status, so it cannot
   * revive a delivered or closed shipment.
   */
  async regenerateOtp(id: string, shipper: AuthUser) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: { shipperId: true },
    });
    if (!s) throw notFound('Shipment');
    if (s.shipperId !== shipper.id)
      throw forbidden('This is not your shipment.');
    const code = otpCode();
    const n = await this.prisma.shipment.updateMany({
      where: { id, status: { in: ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT'] } },
      data: { otpCode: code, otpFailedAttempts: 0 },
    });
    if (n.count === 0) {
      throw invalidState(
        'A new code can only be issued while the shipment is accepted or on the way.',
      );
    }
    return { otpCode: code };
  }

  async proofForParty(id: string, viewer: AuthUser) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: { shipperId: true, trip: { select: { carrierId: true } } },
    });
    if (!s) throw notFound('Shipment');
    if (s.shipperId !== viewer.id && s.trip.carrierId !== viewer.id)
      throw forbidden('This is not your shipment.');
    return this.proof({ shipmentId: id });
  }

  /** Admin panel: any shipment's delivery photo. */
  async proofForAdmin(id: string) {
    const s = await this.prisma.shipment.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!s) throw notFound('Shipment');
    return this.proof({ shipmentId: id });
  }

  async proofByToken(token: string) {
    const s = await this.prisma.shipment.findUnique({
      where: { trackingToken: token },
      select: { id: true },
    });
    if (!s) throw notFound('Tracking link');
    return this.proof({ shipmentId: s.id });
  }

  private async proof(where: { shipmentId: string }) {
    const p = await this.prisma.deliveryProof.findUnique({
      where,
      select: { photo: true, mimeType: true },
    });
    if (!p) throw notFound('Delivery photo');
    return { bytes: Buffer.from(p.photo), mimeType: p.mimeType };
  }
}
