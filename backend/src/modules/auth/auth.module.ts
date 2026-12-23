import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { config } from '../../config/env';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AdminPasswordResetsController } from './admin-password-resets.controller';
import { PasswordResetService } from './password-reset.service';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: config().jwtSecret,
        signOptions: {
          expiresIn: config().jwtTtl as never,
          algorithm: 'HS256',
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController, AdminPasswordResetsController],
  providers: [AuthService, PasswordResetService],
  exports: [PasswordResetService],
})
export class AuthModule {}
