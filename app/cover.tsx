const TONES = ["pink", "raspberry", "plum"];

/** Uploaded cover image, or one set from the title when there is none. Decorative: the title is always next to it. */
export function Cover({ link, eager }: { link: { title: string; cover: string }; eager?: boolean }) {
  const tone = TONES[[...link.title].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TONES.length];
  return (
    <span className={`cover ${tone}`} aria-hidden="true">
      {link.cover ? (
        <img src={`/cover/${link.cover}`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : (
        <span className="cover-title">{link.title}</span>
      )}
    </span>
  );
}
