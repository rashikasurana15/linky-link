"use client";

import { useEffect, useRef, useState } from "react";
import type { Link } from "@/lib/links";
import { Cover } from "./cover";
import { BackIcon, NextIcon, SearchIcon } from "./icons";

type Item = Omit<Link, "url" | "file" | "createdAt"> & {
  hasLink: boolean;
  /** Like "PDF", or null without a document. */
  fileKind: string | null;
};

type Section = { title: string; items: Item[] };

export function Resources({ name, sections }: { name: string; sections: Section[] }) {
  const [query, setQuery] = useState("");

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (item: Item) => {
    const text = `${item.title} ${item.subtitle} ${item.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
  const found = sections
    .map(({ title, items }) => ({ title, items: items.filter(matches) }))
    .filter(({ items }) => items.length > 0);
  const total = found.reduce((sum, { items }) => sum + items.length, 0);

  // Laptops: a section with a single guide can't fill a row, so the other section goes beside it.
  const beside = found.length === 2 && found.some(({ items }) => items.length === 1);

  return (
    <div className="resources">
      <p className="wordmark">{name}</p>
      <main>
        <h1>Choose your free guide</h1>
        {sections.every(({ items }) => items.length === 0) ? (
          <p className="empty">The first guides are on their way. Check back soon.</p>
        ) : (
          <>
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
                aria-label="Search guides by name"
                autoComplete="off"
                enterKeyHint="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </form>
            <p className={total ? "sr-only" : "empty"} role="status">
              {words.length > 0 &&
                (total === 0
                  ? `Nothing found for “${query.trim()}”. Try a shorter word or check the spelling.`
                  : `${total} found`)}
            </p>
            <div className={beside ? "sections beside" : "sections"}>
              {found.map(({ title, items }, index) => (
                <Row key={title} title={title} items={items} turn={index} still={words.length > 0} />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/** How long a row stands still before it moves on, in milliseconds. */
const REST = 4000;

type RowProps = {
  title: string;
  items: Item[];
  /** The place of this row on the page. The rows move in turns, not at the same moment. */
  turn: number;
  /** Doesn't move by itself. */
  still: boolean;
};

/** The guides of a section side by side. The row moves on by one guide at a time, and can be swiped. */
function Row({ title, items, turn, still }: RowProps) {
  const row = useRef<HTMLUListElement>(null);
  const [movable, setMovable] = useState(false);

  /** To the next or the previous guide; after the last one, back to the first. */
  function move(direction: 1 | -1) {
    const list = row.current!;
    const [first, second] = list.children as HTMLCollectionOf<HTMLElement>;
    const end = list.scrollWidth - list.clientWidth;
    if (!second || end < 2) return;
    const width = second.offsetLeft - first.offsetLeft;
    let left = (Math.round(list.scrollLeft / width) + direction) * width;
    if (direction === 1 && list.scrollLeft > end - 2) left = 0;
    if (direction === -1 && list.scrollLeft < 2) left = end;
    list.scrollTo({ left, behavior: calm() ? "auto" : "smooth" });
  }

  useEffect(() => {
    const list = row.current!;
    // By the place of the last guide, as "scrollWidth" is larger while the guides come in.
    const look = new ResizeObserver(() => {
      const last = list.lastElementChild as HTMLElement;
      setMovable(last.offsetLeft + last.offsetWidth - list.offsetLeft > list.clientWidth + 2);
    });
    look.observe(list);
    return () => look.disconnect();
  }, [items.length]);

  useEffect(() => {
    if (still || calm()) return;
    const section = row.current!.parentElement!;
    let next = Date.now() + REST + (turn * REST) / 2;
    // On a touch screen, whatever was tapped last counts as hovered.
    const mouse = window.matchMedia("(hover: hover)").matches;
    const wait = () => (next = Math.max(next, Date.now() + REST + 2000));
    const timer = setInterval(() => {
      // Nothing moves away from under a finger, a mouse or the keyboard.
      if ((mouse && section.matches(":hover")) || section.querySelector(":focus-visible")) return wait();
      if (Date.now() < next || document.visibilityState !== "visible") return;
      const { top, bottom } = row.current!.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight) move(1);
      next += REST;
      if (next < Date.now()) next = Date.now() + REST;
    }, 100);
    section.addEventListener("touchstart", wait, { passive: true });
    section.addEventListener("touchmove", wait, { passive: true });
    section.addEventListener("touchend", wait, { passive: true });
    return () => {
      clearInterval(timer);
      section.removeEventListener("touchstart", wait);
      section.removeEventListener("touchmove", wait);
      section.removeEventListener("touchend", wait);
    };
  }, [still, turn]);

  return (
    <section
      className={movable ? "movable" : undefined}
      style={{ "--guides": items.length } as React.CSSProperties}
      aria-label={title}
    >
      <div className="section-top">
        <h2>{title}</h2>
        <div className="arrows">
          <button type="button" aria-label={`${title}: previous`} onClick={() => move(-1)}>
            <BackIcon />
          </button>
          <button type="button" aria-label={`${title}: next`} onClick={() => move(1)}>
            <NextIcon />
          </button>
        </div>
      </div>
      <ul className="guides" ref={row}>
        {items.map((item, place) => (
          <li key={item.id} style={{ "--place": place } as React.CSSProperties}>
            <Guide item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Whether this person asked their device for less motion. */
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A button for what the guide has: a link, a document or both. With one button, the whole card opens it. */
function Guide({ item }: { item: Item }) {
  const address = `/go/${item.id}?followed`;
  const choices = [];
  if (item.hasLink) choices.push({ name: "Open link", address });
  if (item.fileKind) choices.push({ name: `Open ${item.fileKind}`, address: `${address}&file` });

  return (
    <article className={item.large ? "guide large" : "guide"}>
      <Cover link={item} />
      <div className="guide-text">
        <strong>{item.title}</strong>
        {item.subtitle && <b>{item.subtitle}</b>}
        {item.description && <span>{item.description}</span>}
      </div>
      <div className="guide-choices">
        {choices.map((choice) => (
          <a
            key={choice.name}
            href={choice.address}
            target="_blank"
            rel="noopener"
            aria-label={`${choice.name}: ${item.title}`}
          >
            {choice.name}
          </a>
        ))}
      </div>
    </article>
  );
}
