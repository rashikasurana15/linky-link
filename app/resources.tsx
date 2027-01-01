"use client";

import { useState } from "react";
import type { Link } from "@/lib/links";
import { Cover } from "./cover";
import { ArrowIcon, SearchIcon } from "./icons";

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
              {matches.map((item) => (
                <li key={item.id}>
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

function Guide({ item }: { item: Item }) {
  const size = item.large ? " large" : "";
  const address = `/go/${item.id}?followed`;
  const content = (
    <>
      <Cover link={item} />
      <span className="guide-text">
        <strong>{item.title}</strong>
        {item.subtitle && <b>{item.subtitle}</b>}
        {item.description && <span>{item.description}</span>}
      </span>
    </>
  );

  if (item.hasLink && item.fileKind) {
    return (
      <div className={`guide both${size}`}>
        {content}
        <span className="guide-choices">
          <a href={address} target="_blank" rel="noopener" aria-label={`Open link: ${item.title}`}>
            Open link
          </a>
          <a href={`${address}&file`} target="_blank" rel="noopener" aria-label={`Open ${item.fileKind}: ${item.title}`}>
            Open {item.fileKind}
          </a>
        </span>
      </div>
    );
  }
  return (
    <a className={`guide${size}`} href={address} target="_blank" rel="noopener">
      {content}
      <ArrowIcon />
    </a>
  );
}
