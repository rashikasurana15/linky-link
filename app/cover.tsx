import type { Frame, Link } from "@/lib/links";

export const frameStyle = ({ zoom, x, y }: Frame): React.CSSProperties => ({
  transform: `translate(${x * 100}%, ${y * 100}%) scale(${zoom})`,
});

/** The uploaded photo, or a plain white page. Decorative: the headline is always next to it. */
export function Cover({ link }: { link: Frame & Pick<Link, "cover"> }) {
  return (
    <span className="cover" aria-hidden="true">
      {link.cover ? (
        <img src={`/cover/${link.cover}`} alt="" loading="lazy" decoding="async" style={frameStyle(link)} />
      ) : (
        <span className="cover-page" />
      )}
    </span>
  );
}
