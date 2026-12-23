import { describe, expect, it } from 'vitest';
import { EnvironmentError, readEnvironment } from '../src/config/environment.js';

const database = {
  POSTGRES_USER: 'lanterne',
  POSTGRES_PASSWORD: 'secret',
  POSTGRES_DB: 'lanterne',
};

describe('readEnvironment', () => {
  it('uses the local defaults when only the database credentials are set', () => {
    const environment = readEnvironment(database);

    expect(environment).toEqual({
      production: false,
      port: 3000,
      trustProxy: 0,
      webUrl: 'http://localhost:5173',
      database: {
        host: 'localhost',
        port: 5432,
        username: 'lanterne',
        password: 'secret',
        name: 'lanterne',
      },
    });
  });

  it('reads the ports, the host and the production mode', () => {
    const environment = readEnvironment({
      ...database,
      NODE_ENV: 'production',
      API_PORT: '3100',
      DB_HOST: 'db',
      DB_PORT: '5433',
    });

    expect(environment.production).toBe(true);
    expect(environment.port).toBe(3100);
    expect(environment.database.host).toBe('db');
    expect(environment.database.port).toBe(5433);
  });

  it('names every missing variable and points to .env.example', () => {
    expect(() => readEnvironment({ POSTGRES_USER: 'lanterne' })).toThrow(EnvironmentError);
    expect(() => readEnvironment({ POSTGRES_USER: 'lanterne' })).toThrow(
      /POSTGRES_PASSWORD, POSTGRES_DB.*\.env\.example/,
    );
  });

  it('refuses a port that is not a number between 1 and 65535', () => {
    expect(() => readEnvironment({ ...database, API_PORT: 'trois mille' })).toThrow(
      /API_PORT.*"trois mille"/,
    );
    expect(() => readEnvironment({ ...database, DB_PORT: '70000' })).toThrow(/DB_PORT/);
  });

  it('reads the number of proxies in front of the API', () => {
    expect(readEnvironment({ ...database, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(() => readEnvironment({ ...database, TRUST_PROXY: 'yes' })).toThrow(
      /TRUST_PROXY.*"yes"/,
    );
    expect(() => readEnvironment({ ...database, TRUST_PROXY: '-1' })).toThrow(/TRUST_PROXY/);
  });

  it('reads the address of the web application, without its trailing slash', () => {
    expect(readEnvironment({ ...database, WEB_URL: 'https://lanterne.quest/' }).webUrl).toBe(
      'https://lanterne.quest',
    );
    expect(() => readEnvironment({ ...database, WEB_URL: 'lanterne.quest' })).toThrow(/WEB_URL/);
    expect(() => readEnvironment({ ...database, WEB_URL: 'ftp://lanterne.quest' })).toThrow(
      /WEB_URL/,
    );
  });
});
