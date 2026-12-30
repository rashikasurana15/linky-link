import type { Link } from "@/lib/links";

const TONES = ["rose", "wine", "apricot", "lilac"];

type Props = {
  link: Pick<Link, "title" | "cover" | "wide">;
  /** Picks the colour behind the cover; neighbours in a list get different ones. */
  tone: number;
  eager?: boolean;
};

/** The uploaded cover, or a page set from the title. Decorative: the title is always next to it. */
export function Cover({ link, tone, eager }: Props) {
  const shape = link.cover && link.wide ? "wide" : "";
  return (
    <span className={`cover ${TONES[tone % TONES.length]} ${shape}`} aria-hidden="true">
      {link.cover ? (
        <img src={`/cover/${link.cover}`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : (
        <span className="cover-page">{link.title}</span>
      )}
    </span>
  );
}
