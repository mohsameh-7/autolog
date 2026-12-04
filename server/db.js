import pg from "pg";
import { config } from "./config.js";

// Return DATE columns as plain "YYYY-MM-DD" text, so the date never shifts with time zones.
pg.types.setTypeParser(1082, (value) => value);

// max: 3 keeps serverless functions from opening too many connections.
// ssl: the connection is encrypted; the certificate is not verified (fine for a course project).
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 3,
  ssl: { rejectUnauthorized: false },
});

// Always pass user input in the params array ($1, $2, ...), never inside the SQL text.
export const query = (text, params) => pool.query(text, params);
