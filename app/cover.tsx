import type { Link } from "@/lib/links";

/** The uploaded cover, or a page set from the title. Decorative: the title is always next to it. */
export function Cover({ link, eager }: { link: Pick<Link, "title" | "cover" | "wide">; eager?: boolean }) {
  return (
    <span className={link.cover && link.wide ? "cover wide" : "cover"} aria-hidden="true">
      {link.cover ? (
        <img src={`/cover/${link.cover}`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : (
        <span className="cover-page">{link.title}</span>
      )}
    </span>
  );
}
