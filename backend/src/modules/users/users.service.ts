import { Injectable } from '@nestjs/common';
import { notFound } from '../../common/errors';
import { toUser } from '../../common/mappers';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw notFound('User');
    return toUser(user);
  }
}
