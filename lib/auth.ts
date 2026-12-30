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

/** The address of the admin page: /admin, unless ADMIN_PATH names another one (letters, numbers and dashes). */
function adminPath(): string {
  const path = (process.env.ADMIN_PATH ?? "").trim().replace(/^\/+|\/+$/g, "");
  return /^[a-z0-9-]{1,60}$/i.test(path) ? path : "admin";
}

/** Phone keyboards add a capital letter, a space or a full stop, so those don't matter. */
export function isAdminPath(page: string): boolean {
  return page.toLowerCase().replace(/(%20|[\s.])+$/, "") === adminPath().toLowerCase();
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
