"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Link } from "@/lib/links";
import { Cover } from "./cover";
import { ArrowIcon, ArrowOutIcon, CloseIcon, SearchIcon } from "./icons";

type Item = Omit<Link, "url" | "createdAt">;

type Props = {
  items: Item[];
  /** Account to follow before links open, or null when they open directly. */
  follow: string | null;
  requested?: string;
  /** Text at the top of the page; the newest resource is shown next to it. */
  children: React.ReactNode;
};

export function Library({ items, follow, requested, children }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(requested);
  const [wentToFollow, setWentToFollow] = useState(false);

  const active = follow ? items.find((item) => item.id === openId) : undefined;

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
    if (!active && dialog.current?.open) dialog.current.close();
  }, [active]);

  // Instagram's in-app browser may reload this page on return; ?link= brings the popup back.
  function open(id: string) {
    window.history.replaceState(null, "", `/?link=${encodeURIComponent(id)}`);
    setOpenId(id);
  }

  function close() {
    window.history.replaceState(null, "", "/");
    setOpenId(undefined);
  }

  const linkProps = (item: Item) => ({
    href: `/go/${item.id}`,
    target: "_blank",
    rel: "noopener",
    "aria-haspopup": follow ? ("dialog" as const) : undefined,
    onClick: (event: React.MouseEvent) => {
      if (!follow) return;
      event.preventDefault();
      open(item.id);
    },
  });

  const [latest, ...older] = items;
  if (!latest) {
    return (
      <>
        <section className="hero bare">{children}</section>
        <p className="empty">The first resources are on their way. Check back soon.</p>
      </>
    );
  }

  // Counted from the oldest, so a resource keeps its colour when newer ones are added.
  const tone = (item: Item) => items.length - 1 - items.indexOf(item);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    const text = `${item.title} ${item.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  const searching = words.length > 0;
  const listed = searching ? matches : older;

  return (
    <>
      <section className="hero">
        {children}
        <article className="featured">
          <Cover link={latest} tone={tone(latest)} eager />
          <div className="featured-text">
            <h2>{latest.title}</h2>
            {latest.description && <p>{latest.description}</p>}
            <Facts item={latest} />
            <a className="button primary" {...linkProps(latest)}>
              {latest.button} <ArrowOutIcon />
            </a>
          </div>
        </article>
      </section>

      {older.length > 0 && (
        <section className="library" aria-labelledby="library-title">
          <div className="library-head">
            <h2 id="library-title">Choose your free guide.</h2>
            <p role="status">
              {!searching
                ? "Explore the resources available below."
                : matches.length === 0
                  ? `Nothing found for “${query.trim()}”. Try a shorter word or check the spelling.`
                  : `${matches.length} ${matches.length === 1 ? "result" : "results"} for “${query.trim()}”`}
            </p>
            <form
              className="search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                (document.activeElement as HTMLElement | null)?.blur();
              }}
            >
              <SearchIcon />
              <input
                type="search"
                placeholder="Search by name"
                aria-label="Search resources by name"
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </form>
          </div>

          <ul className="guides">
            {listed.map((item) => (
              <li key={item.id}>
                <a className="guide" {...linkProps(item)}>
                  <Cover link={item} tone={tone(item)} />
                  <span className="guide-text">
                    <strong>{item.title}</strong>
                    {item.description && <span className="guide-description">{item.description}</span>}
                    <Facts item={item} />
                    <span className="guide-action">
                      {item.button} <ArrowIcon />
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dialog
        ref={dialog}
        className="sheet"
        aria-labelledby="follow-title"
        onClose={close}
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        {active && (
          <div className="sheet-body follow">
            <button className="icon-button" type="button" aria-label="Close" onClick={close}>
              <CloseIcon />
            </button>
            <div className="follow-head">
              <Cover link={active} tone={tone(active)} />
              <h2 id="follow-title">Follow to get “{active.title}”</h2>
            </div>
            <p>Follow @{follow} on Instagram, then come back here and tap “Yes, I followed”.</p>
            {/* State changes are deferred so the tapped link isn't re-rendered before the browser follows it. */}
            <a
              className={`button ${wentToFollow ? "outline" : "primary"}`}
              href={`https://www.instagram.com/${follow}/`}
              target="_blank"
              rel="noopener"
              onClick={() => setTimeout(() => setWentToFollow(true))}
            >
              Follow @{follow}
            </a>
            <a
              className={`button ${wentToFollow ? "primary" : "outline"}`}
              href={`/go/${active.id}?followed`}
              target="_blank"
              rel="noopener"
              onClick={() => setTimeout(close)}
            >
              Yes, I followed
            </a>
          </div>
        )}
      </dialog>
    </>
  );
}

function Facts({ item }: { item: Item }) {
  if (!item.label && !item.detail) return null;
  return (
    <span className="facts">
      {item.label && <span className="pill">{item.label}</span>}
      {item.detail && <span className="detail">{item.detail}</span>}
    </span>
  );
}
