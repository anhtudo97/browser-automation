import "server-only"

import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import * as schema from "./schema"

// Reuse one pool across dev hot reloads so Postgres doesn't run out of connections
const globalForDb = globalThis as unknown as { dbPool?: Pool }

function createPool() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set (see .env.example)")
  }

  const pool = new Pool({ connectionString })
  // An idle client erroring (e.g. the database restarting) must not crash the server
  pool.on("error", (error) => console.error("Postgres pool error", error))
  return pool
}

const pool = globalForDb.dbPool ?? createPool()
if (process.env.NODE_ENV !== "production") globalForDb.dbPool = pool

/** Drizzle client. Server-only: import from server components, actions or routes. */
export const db = drizzle(pool, { schema })
