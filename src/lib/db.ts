import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import ws from "ws";
import { PrismaClient } from "../generated/prisma";

const rawUrl = process.env.DATABASE_URL || "";
const PLACEHOLDER_URL = "postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder";
const isNeon = rawUrl.includes("neon.tech") || Boolean(process.env.VERCEL);

function createPrismaClient(): PrismaClient {
  if (isNeon) {
    neonConfig.webSocketConstructor = ws;
    neonConfig.poolQueryViaFetch = true;

    let cleanUrl = (rawUrl || PLACEHOLDER_URL)
      .replace(/[?&]channel_binding=[^&]+/, "")
      .replace(/\?$/, "");

    if (cleanUrl && !cleanUrl.includes("connect_timeout=")) {
      const sep = cleanUrl.includes("?") ? "&" : "?";
      cleanUrl = `${cleanUrl}${sep}connect_timeout=15`;
    }

    const adapter = new PrismaNeon({
      connectionString: cleanUrl,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
      max: 10,
    });
    return new PrismaClient({ adapter, log: ["error", "warn"] });
  }

  const pool = new Pool({
    connectionString: rawUrl || PLACEHOLDER_URL,
    max: 10,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter, log: ["error", "warn"] });
}

const globalForPrisma = globalThis as unknown as {
  supportPrisma: PrismaClient | undefined;
};

export const db = globalForPrisma.supportPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.supportPrisma = db;
}
