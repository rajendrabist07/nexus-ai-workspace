import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

import { validateEnv } from "@/lib/env";

const globalForPrisma = globalThis as {
  prisma?: PrismaClient;
};

let _prisma: PrismaClient | undefined;

/**
 * Build the Prisma client. All database setup (pool, adapter, client) is
 * deferred here so importing this module never touches the database or
 * validates the environment at build time.
 *
 * `validateEnv()` runs on first use so a missing DATABASE_URL produces a
 * clear runtime error instead of a build failure.
 */
function createPrisma(): PrismaClient {
  validateEnv();

  const pool = new Pool({ connectionString: process.env.DATABASE_URL || "" });
  const adapter = new PrismaPg(pool);

  const client = new PrismaClient({
    adapter,
    log: ["query", "warn", "error"],
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }

  return client;
}

/** Get the singleton Prisma client, creating it on first use. */
export function getPrisma(): PrismaClient {
  if (!_prisma) {
    _prisma = globalForPrisma.prisma ?? createPrisma();
  }
  return _prisma;
}

/**
 * Lazy Prisma client proxy. Property access (e.g. `prisma.user.findMany`)
 * resolves to the real client on first use, so the build never instantiates
 * the database connection or validates the environment.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return (getPrisma() as unknown as Record<PropertyKey, unknown>)[prop];
  },
});
