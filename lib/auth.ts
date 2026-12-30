import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 30;
export const MIN_PASSWORD_LENGTH = 12;

function adminPassword(): string | null {
  const password = process.env.ADMIN_PASSWORD ?? "";
  return password.length >= MIN_PASSWORD_LENGTH ? password : null;
}

/**
 * The secret address of the admin page, kept out of the code because anyone may read that.
 * Null until ADMIN_PATH is set to at least 8 letters, numbers or dashes, without the word "admin".
 */
export function adminPath(): string | null {
  const path = (process.env.ADMIN_PATH ?? "").trim().replace(/^\/+|\/+$/g, "");
  return /^[a-z0-9-]{8,60}$/i.test(path) && !/admin/i.test(path) ? path : null;
}

export function passwordReady() {
  return adminPassword() !== null;
}

function safeEqual(a: string, b: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

// Signed with the password itself, so changing the password logs every device out.
function sign(expires: string, password: string) {
  return createHmac("sha256", password).update(`admin:${expires}`).digest("base64url");
}

export async function isAdmin(): Promise<boolean> {
  const password = adminPassword();
  const [expires, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!password || !expires || !signature) return false;
  return safeEqual(signature, sign(expires, password)) && Number(expires) > Date.now();
}

export async function startSession(attempt: string): Promise<boolean> {
  const password = adminPassword();
  if (!password || !safeEqual(attempt, password)) return false;
  const expires = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return true;
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
