import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { TicketCategory } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Trim } from '../../common/dto-helpers';
import { PageQuery } from '../admin/admin.dto';
import { SupportService } from './support.service';

export class CreateTicketDto {
  @IsEnum(TicketCategory)
  category!: TicketCategory;

  @Trim()
  @IsString()
  @Length(10, 1000, {
    message: 'Describe the problem in 10 to 1000 characters.',
  })
  message!: string;

  @IsOptional()
  @IsUUID()
  shipmentId?: string;
}

export class AdminTicketsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['OPEN', 'RESOLVED'])
  status?: 'OPEN' | 'RESOLVED';
}

export class ResolveTicketDto {
  @Trim()
  @IsString()
  @Length(3, 1000)
  reply!: string;
}

@Controller('support/tickets')
@Roles('SHIPPER', 'CARRIER')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  mine(@CurrentUser() user: AuthUser) {
    return this.support.mine(user.id);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTicketDto) {
    return this.support.create(user.id, dto);
  }
}

@Controller('admin/tickets')
@Roles('ADMIN')
export class AdminTicketsController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@Query() q: AdminTicketsQuery) {
    return this.support.adminList(q);
  }

  @Post(':id/resolve')
  @HttpCode(200)
  resolve(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveTicketDto,
  ) {
    return this.support.resolve(id, admin, dto.reply);
  }
}
