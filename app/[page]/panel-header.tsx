"use client";

import Link from "next/link";
import { logout } from "./actions";

export function PanelHeader({ current }: { current: "links" | "visitors" }) {
  return (
    <>
      <header className="panel-header">
        <h1>{current === "links" ? "Your links" : "Visitors"}</h1>
        <nav>
          <a href="/" target="_blank">
            View user page
          </a>
          <button className="text-button" type="button" onClick={() => logout()}>
            Log out
          </button>
        </nav>
      </header>
      <nav className="tabs" aria-label="Admin pages">
        <Link href="?" aria-current={current === "links" ? "page" : undefined}>
          Links
        </Link>
        <Link href="?show=visitors" aria-current={current === "visitors" ? "page" : undefined}>
          Visitors
        </Link>
      </nav>
    </>
  );
}
