import postgres from "postgres";

let client: ReturnType<typeof postgres> | undefined;

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured.");

  // Reuse one client across requests in the same server instance.
  // Supabase Transaction Pooler (PgBouncer) requires prepare:false.
  if (!client) {
    client = postgres(url, {
      prepare: false,
      max: 1,
      connect_timeout: 10,
      idle_timeout: 20
    });
  }

  return client;
}
