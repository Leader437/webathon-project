import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { HousekeepingService } from './housekeeping.service';

@Module({
  imports: [NotificationsModule],
  providers: [HousekeepingService],
})
export class HousekeepingModule {}
