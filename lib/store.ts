import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { cache } from "react";
import { DEFAULT_SETTINGS, NEW_LINK, OLD_DEFAULTS, type Link, type Settings } from "./links";

const hasRedis = Boolean(
  (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
    (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
);

// Vercel's disk is read-only and per-request, so the file fallback only works off Vercel.
export const storeReady = hasRedis || !process.env.VERCEL;

const redis = hasRedis ? Redis.fromEnv() : null;

type FileData = { links: Record<string, Link>; settings: Settings | null };
const folder = path.join(process.cwd(), ".data");
const file = path.join(folder, "store.json");
const coverFile = (id: string) => path.join(folder, `cover-${id}.jpg`);

async function readData(): Promise<FileData> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { links: {}, settings: null };
    throw error;
  }
}

async function writeData(change: (data: FileData) => void) {
  const data = await readData();
  change(data);
  await mkdir(folder, { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2));
}

export async function getLinks(): Promise<Link[]> {
  const links = redis
    ? ((await redis.hgetall<Record<string, Link>>("links")) ?? {})
    : (await readData()).links;
  return Object.values(links)
    .map((link) => ({ ...NEW_LINK, ...link }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getLink(id: string): Promise<Link | null> {
  if (redis) return redis.hget<Link>("links", id);
  const { links } = await readData();
  return Object.hasOwn(links, id) ? links[id] : null;
}

export async function putLink(link: Link) {
  if (redis) await redis.hset("links", { [link.id]: link });
  else await writeData((data) => void (data.links[link.id] = link));
}

export async function removeLink(id: string) {
  if (redis) await redis.hdel("links", id);
  else await writeData((data) => void delete data.links[id]);
}

/** Read once per page view, although both the page and its title need it. */
export const getSettings = cache(async (): Promise<Settings> => {
  const saved = redis ? await redis.get<Settings>("settings") : (await readData()).settings;
  const settings = { ...DEFAULT_SETTINGS, ...saved };
  for (const key of Object.keys(OLD_DEFAULTS) as (keyof Settings)[]) {
    if (OLD_DEFAULTS[key]?.includes(settings[key])) settings[key] = DEFAULT_SETTINGS[key];
  }
  return settings;
});

export async function putSettings(settings: Settings) {
  if (redis) await redis.set("settings", settings);
  else await writeData((data) => void (data.settings = settings));
}

export async function getCover(id: string): Promise<Buffer | null> {
  if (!/^[\w-]{1,20}$/.test(id)) return null;
  if (redis) {
    const data = await redis.get<string>(`cover:${id}`);
    return data ? Buffer.from(data, "base64") : null;
  }
  return readFile(coverFile(id)).catch(() => null);
}

export async function putCover(id: string, image: Buffer) {
  if (redis) {
    await redis.set(`cover:${id}`, image.toString("base64"));
    return;
  }
  await mkdir(folder, { recursive: true });
  await writeFile(coverFile(id), image);
}

export async function removeCover(id: string) {
  if (redis) await redis.del(`cover:${id}`);
  else await rm(coverFile(id), { force: true });
}

/** Counts a login attempt, and says whether this visitor made more than 10 within 15 minutes. */
export async function tooManyLogins(visitor: string): Promise<boolean> {
  if (!redis) return false;
  const key = `logins:${visitor}`;
  await redis.set(key, 0, { nx: true, ex: 15 * 60 });
  return (await redis.incr(key)) > 10;
}
