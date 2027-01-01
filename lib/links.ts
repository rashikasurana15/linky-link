/** How a photo sits in its square frame. */
export type Frame = {
  /** 1 shows the whole photo from edge to edge. */
  zoom: number;
  /** Distance from the middle of the frame, where 1 is the width of the frame. */
  x: number;
  y: number;
};

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 4;

/** An uploaded document. */
export type Doc = { url: string; name: string; size: number };

/** A guide has a web address, a document, or both. */
export type Link = Frame & {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  url: string;
  file: Doc | null;
  /** Id of the uploaded photo, or "" for a plain white page. */
  cover: string;
  /** Shown across the whole card on phones, instead of next to the headline. */
  large: boolean;
  createdAt: number;
};

/** The ids of the guides in each section, as arranged on the admin page. */
export type Order = { pinned: string[]; latest: string[] };

/** The guides of both sections. One that was added after the last change to the order comes first in "latest". */
export function arrange(links: Link[], order: Order) {
  const rest = new Map(links.map((link) => [link.id, link]));
  const take = (ids: string[]) =>
    ids.flatMap((id) => {
      const link = rest.get(id);
      rest.delete(id);
      return link ?? [];
    });
  const pinned = take(order.pinned);
  const latest = take(order.latest);
  return { pinned, latest: [...rest.values(), ...latest] };
}

export type Settings = {
  name: string;
  /** In the headline and intro, *stars* mark the words that stand out. */
  headline: string;
  intro: string;
  /** Account people follow on the first page; empty skips that page. */
  instagram: string;
};

export const NEW_LINK = {
  subtitle: "",
  description: "",
  url: "",
  file: null as Doc | null,
  cover: "",
  large: false,
  zoom: 0.82,
  x: 0,
  y: 0,
};

export const DEFAULT_SETTINGS: Settings = {
  name: "Rashika.",
  headline: "Free *Resources*",
  intro: "Unlock all the free resources",
  instagram: "raashikaaaaaa",
};

/** Page text of earlier versions. Where it was saved unchanged, the current defaults are shown instead. */
export const OLD_DEFAULTS: Partial<Record<keyof Settings, string[]>> = {
  headline: [
    "Learn. Build. Grow.",
    "Build your brand, create better content, grow your business.",
    "Build your *brand*, create better *content*, grow your *business*.",
  ],
  intro: [
    "Free resources to help you grow your brand and business.",
    "Explore practical guides, strategies and free resources to help you strengthen your personal brand, improve your content and grow your business online.",
    "Explore practical *free resources* to help you build your personal brand, improve your content and grow your business online.",
  ],
};

// Keeps hundreds of photos within the free database.
export const MAX_COVER_BYTES = 300_000;

// The free file storage holds 1 GB, and 10 GB of downloads a month.
export const MAX_FILE_BYTES = 25_000_000;

const OFFICE = "application/vnd.openxmlformats-officedocument";

const FILE_TYPES: Record<string, { kind: string; type: string }> = {
  pdf: { kind: "PDF", type: "application/pdf" },
  doc: { kind: "Word file", type: "application/msword" },
  docx: { kind: "Word file", type: `${OFFICE}.wordprocessingml.document` },
  ppt: { kind: "PowerPoint", type: "application/vnd.ms-powerpoint" },
  pptx: { kind: "PowerPoint", type: `${OFFICE}.presentationml.presentation` },
  xls: { kind: "Excel file", type: "application/vnd.ms-excel" },
  xlsx: { kind: "Excel file", type: `${OFFICE}.spreadsheetml.sheet` },
};

export const FILE_ENDINGS = Object.keys(FILE_TYPES).map((ending) => `.${ending}`);

/** What a document is, by the end of its name. Undefined when it can't be uploaded. */
export function fileType(name: string) {
  const ending = name.split(".").pop()!.toLowerCase();
  return name.includes(".") && Object.hasOwn(FILE_TYPES, ending) ? FILE_TYPES[ending] : undefined;
}

export const LINK_PROBLEM = "That link doesn't look right. Paste the full address, like https://example.com/page.";
export const NOTHING_ADDED = "Add a link or a document. At least one is needed.";
export const FILE_PROBLEM = "That document can't be used. Choose a PDF, Word, PowerPoint or Excel file up to 25 MB.";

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
