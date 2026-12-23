import { type DynamicModule, Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { CampaignsModule } from './campaigns/campaigns.module.js';
import { RateLimitModule } from './common/rate-limit.module.js';
import { ConfigModule } from './config/config.module.js';
import type { Environment } from './config/environment.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { PermissionsModule } from './permissions/permissions.module.js';

@Module({})
export class AppModule {
  static forRoot(environment: Environment): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ webUrl: environment.webUrl }),
        RateLimitModule,
        DatabaseModule.forRoot(environment.database),
        HealthModule,
        AuthModule,
        PermissionsModule,
        CampaignsModule,
      ],
    };
  }
}
