import 'dotenv/config';
import pg from 'pg';

const {
  POSTGRES_HOST,
  POSTGRES_DB,
  POSTGRES_USER,
  POSTGRES_PASSWORD,
  POSTGRES_PORT
} = process.env;

export const pool = new pg.Pool({
  host: POSTGRES_HOST,
  port: POSTGRES_PORT ? Number(POSTGRES_PORT) : undefined,
  database: POSTGRES_DB,
  user: POSTGRES_USER,
  password: POSTGRES_PASSWORD
});
