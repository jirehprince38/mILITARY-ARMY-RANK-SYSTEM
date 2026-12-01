import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "usma_admin";
function signature(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
  return createHmac("sha256", secret).update(value).digest("hex");
}
export function makeSession() {
  const value = `admin:${Date.now() + 1000 * 60 * 60 * 8}`;
  return `${value}.${signature(value)}`;
}
export function validSession(token?: string) {
  if (!token) return false;
  const split = token.lastIndexOf(".");
  if (split < 0) return false;
  const value = token.slice(0, split);
  const sig = token.slice(split + 1);
  const expected = signature(value);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  const expiry = Number(value.split(":")[1]);
  return value.startsWith("admin:") && Number.isFinite(expiry) && expiry > Date.now();
}
export async function isAdmin() {
  const jar = await cookies();
  return validSession(jar.get(COOKIE)?.value);
}
export const SESSION_COOKIE = COOKIE;
