import "server-only";
import { cookies } from "next/headers";

const COOKIE = "followed";

/** True when this visitor already tapped "Yes, I followed" for the account. */
export async function saidFollowed(account: string): Promise<boolean> {
  return (await cookies()).get(COOKIE)?.value === account;
}

export async function rememberFollowed(account: string) {
  (await cookies()).set(COOKIE, account, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
