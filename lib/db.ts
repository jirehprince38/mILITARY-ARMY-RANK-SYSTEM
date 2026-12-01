import { neon } from "@neondatabase/serverless";

export function db() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_URL_UNPOOLED;
  if (!url) throw new Error("No Neon database connection URL is configured.");
  return neon(url);
}
