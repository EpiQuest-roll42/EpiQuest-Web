import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnvironmentFile, readEnvironment } from '../config/environment.js';
import { databaseOptions } from './database-options.js';

loadEnvironmentFile();

export default new DataSource(databaseOptions(readEnvironment().database));
