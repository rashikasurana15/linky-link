export type Link = {
  id: string;
  title: string;
  url: string;
  description: string;
  /** Id of the uploaded photo, or "" for a plain white page. */
  cover: string;
  /** Landscape covers fill the large cards; others are shown whole on a mat. */
  wide: boolean;
  createdAt: number;
};

export type Settings = {
  name: string;
  /** In the headline and intro, *stars* mark the words that stand out. */
  headline: string;
  intro: string;
  /** Account people follow on the first page; empty skips that page. */
  instagram: string;
  /** Where "Book a call" goes; empty hides it. */
  call: string;
};

export const NEW_LINK = { description: "", cover: "", wide: false };

export const DEFAULT_SETTINGS: Settings = {
  name: "Rashika.",
  headline: "Build your *brand*, create better *content*, grow your *business*.",
  intro:
    "Explore practical *free resources* to help you build your personal brand, improve your content and grow your business online.",
  instagram: "raashikaaaaaa",
  call: "https://rashika-consultation.vercel.app/",
};

/** Page text of earlier versions. Where it was saved unchanged, the current defaults are shown instead. */
export const OLD_DEFAULTS: Partial<Record<keyof Settings, string[]>> = {
  headline: ["Learn. Build. Grow.", "Build your brand, create better content, grow your business."],
  intro: [
    "Free resources to help you grow your brand and business.",
    "Explore practical guides, strategies and free resources to help you strengthen your personal brand, improve your content and grow your business online.",
  ],
};

// Keeps hundreds of photos within the free database.
export const MAX_COVER_BYTES = 300_000;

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
