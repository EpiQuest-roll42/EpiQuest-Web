import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export interface DatabaseSettings {
  readonly host: string;
  readonly port: number;
  readonly username: string;
  readonly password: string;
  readonly name: string;
}

export interface Environment {
  readonly production: boolean;
  readonly port: number;
  readonly trustProxy: number;
  readonly webUrl: string;
  readonly database: DatabaseSettings;
}

export class EnvironmentError extends Error {
  override readonly name = 'EnvironmentError';
}

const REQUIRED_VARIABLES = ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'] as const;

export function loadEnvironmentFile(path = resolve(process.cwd(), '../../.env')): void {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

export function readEnvironment(variables: NodeJS.ProcessEnv = process.env): Environment {
  const missing = REQUIRED_VARIABLES.filter((name) => !variables[name]);
  if (missing.length > 0) {
    throw new EnvironmentError(
      `Variables d'environnement manquantes : ${missing.join(', ')}. ` +
        'Copiez .env.example en .env à la racine du dépôt et complétez-les.',
    );
  }

  return {
    production: variables.NODE_ENV === 'production',
    port: readPort(variables, 'API_PORT', 3000),
    trustProxy: readProxyHops(variables),
    webUrl: readWebUrl(variables),
    database: {
      host: variables.DB_HOST || 'localhost',
      port: readPort(variables, 'DB_PORT', 5432),
      username: variables.POSTGRES_USER as string,
      password: variables.POSTGRES_PASSWORD as string,
      name: variables.POSTGRES_DB as string,
    },
  };
}

function readPort(variables: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = variables[name];
  if (!raw) {
    return fallback;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new EnvironmentError(
      `${name} doit être un port entre 1 et 65535 (valeur reçue : "${raw}").`,
    );
  }
  return port;
}

function readProxyHops(variables: NodeJS.ProcessEnv): number {
  const raw = variables.TRUST_PROXY;
  if (!raw) {
    return 0;
  }
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 0 || hops > 10) {
    throw new EnvironmentError(
      `TRUST_PROXY doit être le nombre de proxys devant l'API, entre 0 et 10 (valeur reçue : "${raw}").`,
    );
  }
  return hops;
}

function readWebUrl(variables: NodeJS.ProcessEnv): string {
  const raw = variables.WEB_URL || 'http://localhost:5173';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new EnvironmentError(`WEB_URL doit être une adresse web (valeur reçue : "${raw}").`);
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.search || url.hash) {
    throw new EnvironmentError(
      `WEB_URL doit être une adresse http ou https, sans paramètre (valeur reçue : "${raw}").`,
    );
  }
  return url.href.replace(/\/+$/, '');
}
