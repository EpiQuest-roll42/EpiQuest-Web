import { type DynamicModule, Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from '../common/clock.js';

export const WEB_URL = Symbol('WEB_URL');

export interface PublicSettings {
  readonly webUrl: string;
}

@Global()
@Module({})
export class ConfigModule {
  static forRoot(settings: PublicSettings): DynamicModule {
    return {
      module: ConfigModule,
      providers: [
        { provide: WEB_URL, useValue: settings.webUrl },
        { provide: Clock, useClass: SystemClock },
      ],
      exports: [WEB_URL, Clock],
    };
  }
}
