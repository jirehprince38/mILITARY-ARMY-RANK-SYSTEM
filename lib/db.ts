import postgres from "postgres";

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured.");

  // Supabase Transaction Pooler uses PgBouncer transaction mode.
  // Disable prepared statements for compatibility with port 6543.
  return postgres(url, {
    prepare: false,
    max: 1,
    connect_timeout: 10,
    idle_timeout: 20
  });
}
