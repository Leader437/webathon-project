import { Injectable } from '@nestjs/common';
import { Prisma, type VerificationStatus } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  invalidState,
  notFound,
  validationFailed,
} from '../../common/errors';
import { config } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import type { PageQuery } from '../admin/admin.dto';
import { pageArgs, recordAdminAction } from '../admin/audit';
import { sniffImage, type UploadedPhoto } from '../delivery/delivery.service';
import { NotificationsService } from '../notifications/notifications.service';

export enum PaperKind {
  cnic = 'cnic',
  vehicle = 'vehicle',
}

// Never select the photo bytes in a list.
const ROW = {
  id: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
} as const;

type Row = Prisma.CarrierVerificationGetPayload<{ select: typeof ROW }>;

const toSubmission = (v: Row) => ({
  id: v.id,
  status: v.status,
  reviewNote: v.reviewNote,
  reviewedAt: v.reviewedAt?.toISOString() ?? null,
  createdAt: v.createdAt.toISOString(),
});

function checkPhoto(field: string, label: string, file?: UploadedPhoto) {
  if (!file) throw validationFailed(field, `Add a photo of your ${label}.`);
  if (file.size > config().maxUploadBytes)
    throw validationFailed(field, 'The photo must be 1 MB or smaller.');
  const mime = sniffImage(file.buffer);
  if (!mime)
    throw validationFailed(
      field,
      'The photo must be a JPEG, PNG or WebP image.',
    );
  return { bytes: new Uint8Array(file.buffer), mime };
}

@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async status(carrierId: string) {
    const [user, latest] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: carrierId },
        select: { verifiedAt: true },
      }),
      this.prisma.carrierVerification.findFirst({
        where: { carrierId },
        select: ROW,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      verifiedAt: user.verifiedAt?.toISOString() ?? null,
      latest: latest ? toSubmission(latest) : null,
    };
  }

  async submit(
    carrierId: string,
    cnic?: UploadedPhoto,
    vehicle?: UploadedPhoto,
  ) {
    const a = checkPhoto('cnic', 'CNIC', cnic);
    const b = checkPhoto('vehicle', 'vehicle registration', vehicle);
    const { verifiedAt } = await this.prisma.user.findUniqueOrThrow({
      where: { id: carrierId },
      select: { verifiedAt: true },
    });
    if (verifiedAt) throw invalidState('Your account is already verified.');
    try {
      await this.prisma.carrierVerification.create({
        data: {
          carrierId,
          cnicPhoto: a.bytes,
          cnicMime: a.mime,
          vehiclePhoto: b.bytes,
          vehicleMime: b.mime,
        },
        select: { id: true },
      });
    } catch (e) {
      // Partial unique index: one PENDING submission per carrier.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new AppException(
          'ALREADY_EXISTS',
          'Your papers are already waiting for review.',
        );
      throw e;
    }
    return this.status(carrierId);
  }

  // --------------------------------------------------------------- admin

  async adminList(q: PageQuery & { status?: VerificationStatus }) {
    const { page, pageSize, skip, take } = pageArgs(q);
    const text = q.q
      ? ({ contains: q.q, mode: 'insensitive' } as const)
      : undefined;
    const digits = q.q?.replace(/\D/g, '').replace(/^(92|0)/, '') ?? '';
    const where: Prisma.CarrierVerificationWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(text
        ? {
            carrier: {
              OR: [
                { fullName: text },
                { businessName: text },
                ...(digits.length >= 3
                  ? [{ phone: { contains: digits } }]
                  : []),
              ],
            },
          }
        : {}),
    };
    const [rows, total, pendingCount] = await Promise.all([
      this.prisma.carrierVerification.findMany({
        where,
        select: {
          ...ROW,
          carrier: {
            select: {
              id: true,
              fullName: true,
              businessName: true,
              phone: true,
              isActive: true,
            },
          },
          reviewedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: q.status === 'PENDING' ? 'asc' : 'desc' },
        skip,
        take,
      }),
      this.prisma.carrierVerification.count({ where }),
      this.prisma.carrierVerification.count({ where: { status: 'PENDING' } }),
    ]);
    return {
      items: rows.map((r) => ({
        ...toSubmission(r),
        // Photos are erased when papers are rejected.
        hasPapers: r.status !== 'REJECTED',
        carrier: r.carrier,
        reviewedBy: r.reviewedBy,
      })),
      total,
      page,
      pageSize,
      pendingCount,
    };
  }

  async paper(id: string, kind: PaperKind) {
    // Two queries, so only the photo asked for leaves the database.
    const photo =
      kind === PaperKind.cnic
        ? await this.prisma.carrierVerification
            .findUnique({
              where: { id },
              select: { cnicPhoto: true, cnicMime: true },
            })
            .then((v) => v && { bytes: v.cnicPhoto, mime: v.cnicMime })
        : await this.prisma.carrierVerification
            .findUnique({
              where: { id },
              select: { vehiclePhoto: true, vehicleMime: true },
            })
            .then((v) => v && { bytes: v.vehiclePhoto, mime: v.vehicleMime });
    if (!photo?.bytes) throw notFound('Photo');
    return { bytes: Buffer.from(photo.bytes), mimeType: photo.mime };
  }

  approve(id: string, admin: AuthUser) {
    return this.review(id, admin, 'APPROVED', null);
  }

  reject(id: string, admin: AuthUser, reason: string) {
    return this.review(id, admin, 'REJECTED', reason);
  }

  private async review(
    id: string,
    admin: AuthUser,
    status: 'APPROVED' | 'REJECTED',
    note: string | null,
  ) {
    const row = await this.prisma.carrierVerification.findUnique({
      where: { id },
      select: { carrierId: true },
    });
    if (!row) throw notFound('Submission');
    const approved = status === 'APPROVED';
    await this.prisma.$transaction(async (tx) => {
      const n = await tx.carrierVerification.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status,
          reviewNote: note,
          reviewedById: admin.id,
          reviewedAt: new Date(),
          // Rejected papers are not kept.
          ...(approved ? {} : { cnicPhoto: null, vehiclePhoto: null }),
        },
      });
      if (n.count === 0)
        throw invalidState('This submission has already been reviewed.');
      if (approved)
        await tx.user.update({
          where: { id: row.carrierId },
          data: { verifiedAt: new Date() },
        });
      await recordAdminAction(
        tx,
        admin.id,
        approved ? 'CARRIER_VERIFIED' : 'VERIFICATION_REJECTED',
        'USER',
        row.carrierId,
        note,
      );
      await this.notifications.create(
        approved
          ? {
              userId: row.carrierId,
              kind: 'VERIFICATION_APPROVED',
              title: 'You are a verified carrier',
              body: 'Shippers now see the verified badge on your trips.',
              link: '/app/account',
            }
          : {
              userId: row.carrierId,
              kind: 'VERIFICATION_REJECTED',
              title: 'We could not verify your papers',
              body: `Reason: ${note}. Send new photos from your account page.`,
              link: '/app/account',
            },
        tx,
      );
    });
    const after = await this.prisma.carrierVerification.findUniqueOrThrow({
      where: { id },
      select: ROW,
    });
    return toSubmission(after);
  }
}
