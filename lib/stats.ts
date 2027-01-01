import "server-only";
import { createHmac } from "node:crypto";
import { isAdmin } from "./auth";
import { countOnce, getCounts, getFirstMonth, getLinks } from "./store";

// Days start at midnight in India. The Swedish format is 2027-01-31.
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });

const ROBOTS = /(?<!cu)bot|crawl|spider|preview|externalhit|^whatsapp|headless|lighthouse|curl|python/i;

const SOURCES: { id: string; name: string; host?: RegExp; app?: RegExp }[] = [
  { id: "instagram", name: "Instagram", host: /instagram/, app: /Instagram/ },
  { id: "facebook", name: "Facebook", host: /facebook|^fb\./, app: /FBA[NV]/ },
  { id: "whatsapp", name: "WhatsApp", host: /whatsapp/ },
  { id: "youtube", name: "YouTube", host: /youtu/ },
  { id: "google", name: "Google", host: /google/ },
  { id: "linkedin", name: "LinkedIn", host: /linkedin|lnkd/ },
  { id: "threads", name: "Threads", host: /threads/ },
  { id: "telegram", name: "Telegram", host: /telegram|^t\.me$/ },
  { id: "x", name: "X", host: /twitter|^t\.co$|^x\.com$/ },
  { id: "other", name: "Other websites", host: /./ },
  { id: "direct", name: "Direct link, or an app like WhatsApp" },
];

function findSource(from: string, agent: string, ownHost: string) {
  const inApp = SOURCES.find(({ app }) => app?.test(agent));
  if (inApp) return inApp.id;
  const host = URL.canParse(from) ? new URL(from).hostname : "";
  if (!host || host === ownHost.split(":")[0]) return "direct";
  return SOURCES.find((source) => source.host?.test(host))!.id;
}

/**
 * Counts a person once a day for each thing they do. Nothing about them is kept: their browser has a random code
 * for one day (see "tell"). Without one, they are told apart by their connection and browser, which is less exact:
 * phones change their address, and people on one mobile network can share it.
 */
export async function count(what: "visit" | "follow" | "yes" | `open:${string}`, headers: Headers, from = "") {
  try {
    const agent = headers.get("user-agent") ?? "";
    const loadedAhead = /prefetch|prerender|preview/.test(headers.get("sec-purpose") ?? headers.get("purpose") ?? "");
    if (!agent || ROBOTS.test(agent) || loadedAhead || (await isAdmin())) return;
    const day = dayFormat.format(new Date());
    const code = /(?:^|; )visitor=([a-z0-9]{10,40})(?:;|$)/.exec(headers.get("cookie") ?? "")?.[1];
    const address = headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    const person = createHmac("sha256", process.env.ADMIN_PASSWORD ?? "")
      .update(`${day}|${code ?? `${address}|${agent}`}`)
      .digest("base64url")
      .slice(0, 16);
    if (what !== "visit") return await countOnce(day, person, what);
    const country = headers.get("x-vercel-ip-country") ?? "";
    const source = findSource(from, agent, headers.get("host") ?? "");
    await countOnce(day, person, what, `:${source}:${/^[A-Z]{2}$/.test(country) ? country : "--"}`);
  } catch (error) {
    // The page matters more than the count.
    console.error("Couldn't count this visit.", error);
  }
}

export const ALL_TIME = 0;

export const PERIODS = [
  { days: 7, name: "7 days" },
  { days: 30, name: "30 days" },
  { days: 91, name: "3 months" },
  { days: ALL_TIME, name: "All time" },
];

export type Bar = { label: string; title: string; count: number };
export type Ranked = { name: string; count: number }[];

export async function getStats(period: number) {
  const today = dayFormat.format(new Date());
  const first = period === ALL_TIME ? ((await getFirstMonth()) ?? today.slice(0, 7)) : null;
  const days = first ? Math.round((Date.parse(today) - Date.parse(`${first}-01`)) / 86_400_000) + 1 : period;
  const list = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (days - 1 - index));
    return date.toISOString().slice(0, 10);
  });
  const months = [...new Set(list.map((day) => day.slice(0, 7)))];
  const [links, ...counts] = await Promise.all([getLinks(), ...months.map(getCounts)]);

  const visits = new Map(list.map((day) => [day, 0]));
  const totals = { visit: 0, follow: 0, yes: 0, open: 0 };
  const guides = new Map<string, number>();
  const sources = new Map<string, number>();
  const countries = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, count: number) => map.set(key, (map.get(key) ?? 0) + count);

  months.forEach((month, index) => {
    for (const [field, value] of Object.entries(counts[index])) {
      const [date, what, detail, country] = field.split(":");
      const day = `${month}-${date}`;
      const count = Number(value);
      if (!visits.has(day) || !Object.hasOwn(totals, what)) continue;
      totals[what as keyof typeof totals] += count;
      if (what === "open") add(guides, detail, count);
      if (what === "visit") {
        add(visits, day, count);
        add(sources, detail, count);
        add(countries, country, count);
      }
    }
  });

  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  const short = (day: string) => format(day, { day: "numeric", month: "short" });

  let bars: Bar[];
  if (first) {
    bars = months.map((month) => ({
      label: month === today.slice(0, 7) ? "This month" : format(`${month}-01`, { month: "short", year: "numeric" }),
      title: format(`${month}-01`, { month: "long", year: "numeric" }),
      count: list.reduce((sum, day) => sum + (day.startsWith(month) ? visits.get(day)! : 0), 0),
    }));
  } else if (days > 31) {
    bars = Array.from({ length: Math.ceil(days / 7) }, (_, week) => {
      const part = list.slice(week * 7, week * 7 + 7);
      const last = part.at(-1)!;
      return {
        label: last === today ? "This week" : short(part[0]),
        title: `${short(part[0])} to ${last === today ? "today" : short(last)}`,
        count: part.reduce((sum, day) => sum + visits.get(day)!, 0),
      };
    });
  } else {
    bars = list.map((day) => ({
      label: days === 7 ? format(day, { weekday: "short" }) : day === today ? "Today" : short(day),
      title: day === today ? "Today" : format(day, { weekday: "long", day: "numeric", month: "long" }),
      count: visits.get(day)!,
    }));
  }

  const countryNames = new Intl.DisplayNames("en", { type: "region" });
  const rank = (map: Map<string, number>, name: (key: string) => string): Ranked =>
    [...map].map(([key, count]) => ({ name: name(key), count })).sort((a, b) => b.count - a.count);

  return {
    today: visits.get(today)!,
    totals,
    bars,
    guides: rank(guides, (id) => links.find((link) => link.id === id)?.title ?? "A deleted guide"),
    sources: rank(sources, (id) => SOURCES.find((source) => source.id === id)?.name ?? id),
    countries: rank(countries, (code) => (code === "--" ? "Not known" : (countryNames.of(code) ?? code))),
  };
}
