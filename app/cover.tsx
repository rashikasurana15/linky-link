import type { Link } from "@/lib/links";

/** The uploaded photo, or a plain white page. Decorative: the headline is always next to it. */
export function Cover({ link }: { link: Pick<Link, "cover" | "wide"> }) {
  return (
    <span className={link.cover && link.wide ? "cover wide" : "cover"} aria-hidden="true">
      {link.cover ? (
        <img src={`/cover/${link.cover}`} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="cover-page" />
      )}
    </span>
  );
}
