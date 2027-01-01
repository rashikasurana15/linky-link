"use client";

import { useState } from "react";
import type { Link } from "@/lib/links";
import { Cover } from "./cover";
import { SearchIcon } from "./icons";

type Item = Omit<Link, "url" | "file" | "createdAt"> & {
  hasLink: boolean;
  /** Like "PDF", or null without a document. */
  fileKind: string | null;
};

export function Resources({ name, items }: { name: string; items: Item[] }) {
  const [query, setQuery] = useState("");

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    const text = `${item.title} ${item.subtitle} ${item.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  // Laptops show three guides in a row. The last ones go two in a row where that leaves no empty place.
  const halves = [0, 4, 2][matches.length % 3];

  return (
    <div className="resources">
      <p className="wordmark">{name}</p>
      <main>
        <h1>Choose your free guide</h1>
        {items.length === 0 ? (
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
            <p className={matches.length ? "sr-only" : "empty"} role="status">
              {words.length > 0 &&
                (matches.length === 0
                  ? `Nothing found for “${query.trim()}”. Try a shorter word or check the spelling.`
                  : `${matches.length} found`)}
            </p>
            <ul className="guides">
              {matches.map((item, index) => (
                <li key={item.id} className={index >= matches.length - halves ? "half" : undefined}>
                  <Guide item={item} />
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}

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
