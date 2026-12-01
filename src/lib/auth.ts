import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { config } from "./config";

/**
 * Admin access is a single shared password (ADMIN_PASSWORD). After login we set a
 * signed, httpOnly cookie that expires after SESSION_DAYS.
 */

export const ADMIN_COOKIE = "dab_admin";
const SESSION_DAYS = 30;

function secret() {
  const s = config.sessionSecret || config.adminPassword;
  if (!s) throw new Error("ADMIN_PASSWORD is not set");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("hex");

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(input: string) {
  if (!config.adminPassword) return false;
  // Compare HMACs so the comparison is constant-time regardless of length.
  return safeEqual(sign(`pw:${input}`), sign(`pw:${config.adminPassword}`));
}

export function createSessionToken() {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return { token: `${exp}.${sign(`session:${exp}`)}`, expires: new Date(exp) };
}

export function isValidSessionToken(token: string | undefined) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  try {
    return safeEqual(sig, sign(`session:${exp}`));
  } catch {
    return false;
  }
}

export async function isAdmin() {
  await connection(); // always check the session per request, never at build time
  return isValidSessionToken((await cookies()).get(ADMIN_COOKIE)?.value);
}

/** Call at the top of any admin-only server code. */
export async function requireAdmin(returnTo?: string) {
  if (!(await isAdmin()))
    redirect(returnTo ? `/admin/login?next=${encodeURIComponent(returnTo)}` : "/admin/login");
}
