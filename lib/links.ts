export type Link = {
  id: string;
  title: string;
  url: string;
  description: string;
  /** Small pill, e.g. "Free". */
  label: string;
  /** Small line under the description, e.g. "PDF, 24 pages". */
  detail: string;
  button: string;
  /** Id of the uploaded cover, or "" for the generated one. */
  cover: string;
  /** Landscape covers fill their frame; others are shown whole on a mat. */
  wide: boolean;
  createdAt: number;
};

export type Settings = {
  name: string;
  eyebrow: string;
  headline: string;
  intro: string;
  /** Account the popup asks people to follow; empty turns the popup off. */
  instagram: string;
};

export const NEW_LINK = { description: "", label: "Free", detail: "", button: "Get the free guide", cover: "", wide: false };

export const DEFAULT_SETTINGS: Settings = {
  name: "Rashika.",
  eyebrow: "Your space to learn & grow",
  headline: "Build your brand, create better content, grow your business.",
  intro:
    "Explore practical guides, strategies and free resources to help you strengthen your personal brand, improve your content and grow your business online.",
  instagram: "raashikaaaaaa",
};

/** The first version's page text. Where it was saved unchanged, the current defaults are shown instead. */
export const OLD_DEFAULTS: Partial<Settings> = {
  eyebrow: "The resource library",
  headline: "Learn. Build. Grow.",
  intro: "Free resources to help you grow your brand and business.",
};

export const MAX_COVER_BYTES = 700_000;

export function parseUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) && !/^[^/]+:\d+(\/|$)/.test(value);
  try {
    const url = new URL(hasScheme ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Accepts "name", "@name" or a profile URL. Returns "" when empty and null when invalid. */
export function parseInstagram(input: string): string | null {
  const name = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();
  if (!name) return input.trim() ? null : "";
  return /^[a-z0-9._]{1,30}$/.test(name) ? name : null;
}
