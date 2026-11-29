import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Route modules are evaluated during `next build`; the actual connection is
  // only opened when a request runs. Production must still provide DATABASE_URL.
  if (!process.env.DATABASE_URL && process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production");
  const connectionString = process.env.DATABASE_URL ?? "postgresql://pdgrowth:pdgrowth_local@localhost:5433/pdgrowth?schema=public";
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// A development server may retain the previous generated client after a schema change.
const cached = globalForPrisma.prisma;
export const db = cached instanceof PrismaClient ? cached : createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
