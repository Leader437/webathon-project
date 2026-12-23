import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { CsrfHeaderGuard } from './common/guards/csrf.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { UserThrottlerGuard } from './common/guards/user-throttler.guard';
import { config } from './config/env';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { CitiesModule } from './modules/cities/cities.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { HealthModule } from './modules/health/health.module';
import { HousekeepingModule } from './modules/housekeeping/housekeeping.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { RouteAlertsModule } from './modules/route-alerts/route-alerts.module';
import { SearchModule } from './modules/search/search.module';
import { ShipmentsModule } from './modules/shipments/shipments.module';
import { SupportModule } from './modules/support/support.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { TripsModule } from './modules/trips/trips.module';
import { UsersModule } from './modules/users/users.module';
import { VerificationModule } from './modules/verification/verification.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Per signed-in user, or per IP for visitors; auth and upload routes are stricter.
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: () => config().rateLimit },
    ]),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    CitiesModule,
    PricingModule,
    TripsModule,
    SearchModule,
    ShipmentsModule,
    DeliveryModule,
    TrackingModule,
    DashboardModule,
    AdminModule,
    NotificationsModule,
    PaymentsModule,
    RouteAlertsModule,
    ReviewsModule,
    VerificationModule,
    SupportModule,
    HousekeepingModule,
  ],
  providers: [
    // Guard order matters: rate limit → CSRF header → authentication → role.
    { provide: APP_GUARD, useClass: UserThrottlerGuard },
    { provide: APP_GUARD, useClass: CsrfHeaderGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
