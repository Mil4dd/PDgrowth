import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Route modules are evaluated during `next build`; the actual connection is
  // only opened when a request runs. Production must still provide DATABASE_URL.
  const connectionString = process.env.DATABASE_URL ?? "postgresql://pdgrowth:pdgrowth_local@localhost:5433/pdgrowth?schema=public";
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
