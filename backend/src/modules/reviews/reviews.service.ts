import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  AppException,
  forbidden,
  invalidState,
  notFound,
} from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(
    shipmentId: string,
    author: AuthUser,
    rating: number,
    comment?: string,
  ) {
    const s = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        status: true,
        shipperId: true,
        referenceCode: true,
        trip: { select: { carrierId: true } },
      },
    });
    if (!s) throw notFound('Shipment');
    const isShipper = s.shipperId === author.id;
    if (!isShipper && s.trip.carrierId !== author.id)
      throw forbidden('This is not your shipment.');
    if (!s.shipperId) throw invalidState('Direct bookings cannot be reviewed.');
    if (s.status !== 'DELIVERED')
      throw invalidState('You can leave a review after delivery.');
    const subjectId = isShipper ? s.trip.carrierId : s.shipperId;

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.review.create({
          data: {
            shipmentId,
            authorId: author.id,
            subjectId,
            rating,
            comment: comment ?? null,
          },
        });
        await tx.user.update({
          where: { id: subjectId },
          data: {
            ratingSum: { increment: rating },
            ratingCount: { increment: 1 },
          },
        });
        await this.notifications.create(
          {
            userId: subjectId,
            shipmentId,
            kind: 'REVIEW_RECEIVED',
            title: `You got ${rating} out of 5 for ${s.referenceCode}`,
            body: comment ?? 'The other side rated this delivery.',
            link: `/app/people/${subjectId}`,
          },
          tx,
        );
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new AppException(
          'ALREADY_EXISTS',
          'You have already reviewed this delivery.',
        );
      throw e;
    }
    return { rating, comment: comment ?? null };
  }
}
