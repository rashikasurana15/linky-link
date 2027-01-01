"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { endSession, isAdmin, startSession } from "@/lib/auth";
import { allowUpload, findDocument, removeDocument } from "@/lib/documents";
import {
  FILE_PROBLEM,
  fileType,
  LINK_PROBLEM,
  MAX_COVER_BYTES,
  MAX_FILE_BYTES,
  MAX_ZOOM,
  MIN_ZOOM,
  NEW_LINK,
  NOTHING_ADDED,
  parseInstagram,
  parseUrl,
  type Order,
} from "@/lib/links";
import {
  getLink,
  getLinks,
  putCover,
  putLink,
  putOrder,
  putSettings,
  removeCover,
  removeLink,
  tooManyLogins,
} from "@/lib/store";

const LOGGED_OUT = "You were logged out. Reload the page and log in again.";

const text = (data: FormData, name: string, max = 2000) => String(data.get(name) ?? "").trim().slice(0, max);

/** A number between the limits, or what it was when the form holds none. */
function number(data: FormData, name: "zoom" | "x" | "y", min: number, max: number) {
  const value = Number.parseFloat(text(data, name));
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : NEW_LINK[name];
}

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

/** Lets the browser send one document straight to the file storage, as it is too big to pass through an action. */
export async function startUpload(name: string, size: number): Promise<{ path: string; token: string } | string> {
  if (!(await isAdmin())) return LOGGED_OUT;
  if (!fileType(String(name)) || !(size > 0 && size <= MAX_FILE_BYTES)) return FILE_PROBLEM;
  return allowUpload(String(name));
}

export async function saveLink(data: FormData): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;

  const title = text(data, "title", 120);
  if (!title) return "Add a head title.";
  const url = text(data, "url") && parseUrl(text(data, "url"));
  if (url === null) return LINK_PROBLEM;

  const id = text(data, "id");
  const existing = id ? await getLink(id) : null;
  if (id && !existing) return "This link was already deleted. Reload the page.";

  let file = data.has("removeFile") ? null : (existing?.file ?? null);
  const uploaded = text(data, "file");
  if (uploaded) {
    file = await findDocument(uploaded);
    if (!file) return "The document didn't arrive. Choose it again.";
  }
  if (!url && !file) return NOTHING_ADDED;

  const oldCover = existing?.cover ?? "";
  let cover = data.has("removeCover") ? "" : oldCover;
  const upload = data.get("cover");
  if (upload instanceof File && upload.size > 0) {
    const image = Buffer.from(await upload.arrayBuffer());
    const isJpeg = image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    if (!isJpeg || image.length > MAX_COVER_BYTES) return "That photo couldn't be used. Try another one.";
    cover = newId();
    await putCover(cover, image);
  }

  await putLink({
    id: existing?.id ?? newId(),
    title,
    subtitle: text(data, "subtitle", 120),
    description: text(data, "description", 300),
    url,
    file,
    cover,
    large: cover !== "" && data.get("size") === "large",
    zoom: number(data, "zoom", MIN_ZOOM, MAX_ZOOM),
    x: number(data, "x", -MAX_ZOOM / 2, MAX_ZOOM / 2),
    y: number(data, "y", -MAX_ZOOM / 2, MAX_ZOOM / 2),
    createdAt: existing?.createdAt ?? Date.now(),
  });
  if (oldCover && oldCover !== cover) await removeCover(oldCover);
  if (existing?.file && existing.file.url !== file?.url) await removeDocument(existing.file);
  refreshAdmin();
  return null;
}

export async function deleteLink(id: string): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;
  const link = await getLink(id);
  await removeLink(id);
  if (link?.cover) await removeCover(link.cover);
  if (link?.file) await removeDocument(link.file);
  refreshAdmin();
  return null;
}

export async function saveOrder(order: Order): Promise<string | null> {
  if (!(await isAdmin())) return LOGGED_OUT;
  // Keeps each guide that still exists once.
  const ids = new Set((await getLinks()).map((link) => link.id));
  const keep = (list: string[]) => list.filter((id) => ids.delete(id));
  await putOrder({ pinned: keep(order.pinned), latest: keep(order.latest) });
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
  await putSettings({ name, headline, intro: text(data, "intro", 200), instagram });
  refreshAdmin();
  return null;
}
