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
import { timeKarachi } from '../../common/utils/dates';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ShipmentsService } from '../shipments/shipments.service';

export const MAX_OTP_ATTEMPTS = 5;
/** How long delivery stays locked after the 5th wrong code. */
export const OTP_LOCK_MINUTES = 30;

function lockedError(until: Date) {
  const minutesLeft = Math.max(
    1,
    Math.ceil((until.getTime() - Date.now()) / 60_000),
  );
  return new AppException(
    'OTP_LOCKED',
    `Too many wrong codes. Delivery is locked until ${timeKarachi(until)} (${minutesLeft} min). Ask the shipper to confirm the code.`,
    { lockedUntil: until.toISOString(), retryAfterSeconds: minutesLeft * 60 },
  );
}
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
    private readonly notifications: NotificationsService,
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
    if (s.otpLockedUntil && s.otpLockedUntil > new Date())
      throw lockedError(s.otpLockedUntil);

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
      throw await this.wrongCode(s);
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
          otpLockedUntil: null,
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
      if (s.shipperId)
        await this.notifications.create(
          {
            userId: s.shipperId,
            shipmentId: id,
            kind: 'SHIPMENT_DELIVERED',
            title: `${s.referenceCode} delivered`,
            body: 'Your receiver confirmed with the delivery code. See the photo and rate the carrier.',
            link: `/app/shipments/${id}`,
          },
          tx,
        );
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
   * Counts a wrong code in one atomic UPDATE. A lock that has run out starts a
   * fresh count; the 5th wrong code in a row sets a 30-minute lock and alerts
   * the shipper. Concurrent guesses can never push past the limit.
   */
  private async wrongCode(s: {
    id: string;
    shipperId: string | null;
    referenceCode: string;
  }): Promise<AppException> {
    const rows = await this.prisma.$queryRaw<
      { attempts: number; locked_until: Date | null }[]
    >`
      UPDATE shipments AS sh SET
        otp_failed_attempts = calc.next,
        otp_locked_until = CASE WHEN calc.next >= ${MAX_OTP_ATTEMPTS}::int
          THEN now() + make_interval(mins => ${OTP_LOCK_MINUTES}::int) ELSE NULL END,
        updated_at = now()
      FROM (
        SELECT id,
               CASE WHEN otp_locked_until IS NOT NULL AND otp_locked_until <= now()
                    THEN 1 ELSE otp_failed_attempts + 1 END AS next
          FROM shipments
         WHERE id = ${s.id}::uuid
           AND (otp_locked_until IS NULL OR otp_locked_until <= now())
           AND (otp_failed_attempts < ${MAX_OTP_ATTEMPTS}::int OR otp_locked_until IS NOT NULL)
           FOR UPDATE
      ) AS calc
      WHERE sh.id = calc.id
      RETURNING sh.otp_failed_attempts AS attempts, sh.otp_locked_until AS locked_until`;

    const row = rows[0];
    if (!row) {
      // Someone else's guess locked it first.
      const now = await this.prisma.shipment.findUniqueOrThrow({
        where: { id: s.id },
        select: { otpLockedUntil: true },
      });
      return lockedError(
        now.otpLockedUntil ?? new Date(Date.now() + OTP_LOCK_MINUTES * 60_000),
      );
    }
    if (row.locked_until) {
      await this.alertShipper(s, row.locked_until);
      return lockedError(row.locked_until);
    }
    const attemptsLeft = Math.max(0, MAX_OTP_ATTEMPTS - row.attempts);
    return new AppException(
      'OTP_INCORRECT',
      `Incorrect delivery code. ${attemptsLeft} attempt(s) left.`,
      { attemptsLeft },
    );
  }

  private async alertShipper(
    s: { id: string; shipperId: string | null; referenceCode: string },
    until: Date,
  ) {
    if (!s.shipperId) return; // direct booking: the carrier already sees the error
    await this.notifications.create({
      userId: s.shipperId,
      shipmentId: s.id,
      kind: 'OTP_LOCKED',
      link: `/app/shipments/${s.id}`,
      title: `5 wrong delivery codes on ${s.referenceCode}`,
      body: `The driver entered a wrong delivery code 5 times. Delivery is locked until ${timeKarachi(until)}. Check that your receiver has the right code, or issue a new one.`,
    });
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
      data: { otpCode: code, otpFailedAttempts: 0, otpLockedUntil: null },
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
