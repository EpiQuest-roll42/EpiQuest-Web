import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DataSourceOptions } from 'typeorm';
import { Session } from '../auth/session.entity.js';
import { CampaignMember } from '../campaigns/campaign-member.entity.js';
import { Campaign } from '../campaigns/campaign.entity.js';
import { Character } from '../characters/character.entity.js';
import type { DatabaseSettings } from '../config/environment.js';
import { User } from '../users/user.entity.js';

const migrationsDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export function databaseOptions(settings: DatabaseSettings): DataSourceOptions {
  return {
    type: 'postgres',
    host: settings.host,
    port: settings.port,
    username: settings.username,
    password: settings.password,
    database: settings.name,
    uuidExtension: 'pgcrypto',
    entities: [User, Session, Campaign, CampaignMember, Character],
    migrations: [join(migrationsDirectory, '*.js')],
    synchronize: false,
  };
}
