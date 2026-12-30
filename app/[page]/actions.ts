"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { endSession, isAdmin, startSession } from "@/lib/auth";
import { MAX_COVER_BYTES, parseInstagram, parseUrl } from "@/lib/links";
import { getLink, putCover, putLink, putSettings, removeCover, removeLink, tooManyLogins } from "@/lib/store";

const LOGGED_OUT = "You were logged out. Reload the page and log in again.";

const text = (data: FormData, name: string, max = 2000) => String(data.get(name) ?? "").trim().slice(0, max);
const newId = () => randomBytes(6).toString("base64url");

const refreshAdmin = () => revalidatePath("/[page]", "page");

/** Each action returns an error message, or null when it worked. */
export async function login(data: FormData): Promise<string | null> {
  // Vercel overwrites this header with the real address, so a visitor can't fake it.
  const visitor = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (await tooManyLogins(visitor)) return "Too many tries. Wait 15 minutes, then try again.";
  if (!(await startSession(String(data.get("password") ?? "")))) return "Wrong password. Try again.";
  refreshAdmin();
  return null;
}

export async function logout() {
  await endSession();
  refreshAdmin();
}

export async function saveLink(data: FormData): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;

  const title = text(data, "title", 120);
  if (!title) return "Add a headline.";
  const url = parseUrl(text(data, "url"));
  if (!url) return "That link doesn't look right. Paste the full address, like https://example.com/page.";

  const id = text(data, "id");
  const existing = id ? await getLink(id) : null;
  if (id && !existing) return "This link was already deleted. Reload the page.";

  const oldCover = existing?.cover ?? "";
  let cover = data.has("removeCover") ? "" : oldCover;
  let wide = existing?.wide ?? false;
  const upload = data.get("cover");
  if (upload instanceof File && upload.size > 0) {
    const image = Buffer.from(await upload.arrayBuffer());
    const isJpeg = image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    if (!isJpeg || image.length > MAX_COVER_BYTES) return "That photo couldn't be used. Try another one.";
    cover = newId();
    await putCover(cover, image);
    wide = data.has("wide");
  }

  await putLink({
    id: existing?.id ?? newId(),
    title,
    url,
    description: text(data, "description", 200),
    cover,
    wide,
    createdAt: existing?.createdAt ?? Date.now(),
  });
  if (oldCover && oldCover !== cover) await removeCover(oldCover);
  refreshAdmin();
  return null;
}

export async function deleteLink(id: string): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;
  const link = await getLink(id);
  await removeLink(id);
  if (link?.cover) await removeCover(link.cover);
  refreshAdmin();
  return null;
}

export async function saveSettings(data: FormData): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;
  const name = text(data, "name", 40);
  const headline = text(data, "headline", 100).replace(/\s+/g, " ");
  if (!name || !headline) return "Add a name and a headline.";
  const instagram = parseInstagram(text(data, "instagram"));
  if (instagram === null) {
    return "That Instagram account doesn't look right. Use the username, like @yourname.";
  }
  const callInput = text(data, "call");
  const call = callInput ? parseUrl(callInput) : "";
  if (call === null) return "The “Book a call” link doesn't look right. Paste the full address.";
  await putSettings({ name, headline, intro: text(data, "intro", 200), instagram, call });
  refreshAdmin();
  return null;
}
