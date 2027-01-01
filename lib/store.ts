import "server-only";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { cache } from "react";
import { DEFAULT_SETTINGS, NEW_LINK, OLD_DEFAULTS, type Link, type Order, type Settings } from "./links";

const hasRedis = Boolean(
  (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) ||
    (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
);

// Vercel's disk is read-only and per-request, so the file fallback only works off Vercel.
export const storeReady = hasRedis || !process.env.VERCEL;

const redis = hasRedis ? Redis.fromEnv() : null;

type Counts = Record<string, number>;
type FileData = {
  links: Record<string, Link>;
  settings: Settings | null;
  order?: Order;
  seen?: Record<string, 1>;
  stats?: Record<string, Counts>;
};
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

// One at a time, so that two changes at once don't undo each other.
let lastWrite: Promise<void> = Promise.resolve();

function writeData(change: (data: FileData) => void): Promise<void> {
  const write = lastWrite.then(async () => {
    const data = await readData();
    change(data);
    await mkdir(folder, { recursive: true });
    // In two steps, so that nobody reads a half-written file.
    await writeFile(`${file}.new`, JSON.stringify(data, null, 2));
    await rename(`${file}.new`, file);
  });
  lastWrite = write.catch(() => {});
  return write;
}

/** Newest first. */
export async function getLinks(): Promise<Link[]> {
  const links = redis
    ? ((await redis.hgetall<Record<string, Link>>("links")) ?? {})
    : (await readData()).links;
  return Object.values(links)
    .map((link) => ({ ...NEW_LINK, ...link }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function getLink(id: string): Promise<Link | null> {
  let link: Link | null;
  if (redis) {
    link = await redis.hget<Link>("links", id);
  } else {
    const { links } = await readData();
    link = Object.hasOwn(links, id) ? links[id] : null;
  }
  return link && { ...NEW_LINK, ...link };
}

export async function putLink(link: Link) {
  if (redis) await redis.hset("links", { [link.id]: link });
  else await writeData((data) => void (data.links[link.id] = link));
}

export async function removeLink(id: string) {
  if (redis) await redis.hdel("links", id);
  else await writeData((data) => void delete data.links[id]);
}

export async function getOrder(): Promise<Order> {
  const order = redis ? await redis.get<Order>("order") : (await readData()).order;
  return order ?? { pinned: [], latest: [] };
}

export async function putOrder(order: Order) {
  if (redis) await redis.set("order", order);
  else await writeData((data) => void (data.order = order));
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

/** Adds 1 to a count of that day, unless this person is already in it. Two commands, as the free database has a monthly limit. */
const COUNT_ONCE = `if redis.call("SET", KEYS[1], 1, "NX", "EX", ARGV[1]) then
  redis.call("HINCRBY", KEYS[2], ARGV[2], 1)
end`;

export async function countOnce(day: string, person: string, what: string, detail = "") {
  const seen = `seen:${day}:${person}:${what}`;
  const month = `stats:${day.slice(0, 7)}`;
  const field = `${day.slice(8)}:${what}${detail}`;
  if (redis) {
    await redis.eval(COUNT_ONCE, [seen, month], [26 * 60 * 60, field]);
    return;
  }
  await writeData((data) => {
    data.seen ??= {};
    if (data.seen[seen]) return;
    data.seen[seen] = 1;
    const counts = ((data.stats ??= {})[month] ??= {});
    counts[field] = (counts[field] ?? 0) + 1;
  });
}

/** The first month with counts, like "2027-01". */
export async function getFirstMonth(): Promise<string | undefined> {
  const keys = redis ? await redis.keys("stats:*") : Object.keys((await readData()).stats ?? {});
  return keys.sort()[0]?.slice("stats:".length);
}

/** The counts of a month like "2027-01", by "day:what" such as "05:visit:instagram:IN". */
export async function getCounts(month: string): Promise<Counts> {
  if (redis) return (await redis.hgetall<Counts>(`stats:${month}`)) ?? {};
  return (await readData()).stats?.[`stats:${month}`] ?? {};
}
