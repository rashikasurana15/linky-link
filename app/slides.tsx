"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowOutIcon } from "./icons";

/** Added to the address when someone leaves for Instagram, so it survives a reload on the way back. */
const LEFT = "back";

function setLeft(left: boolean) {
  const url = new URL(window.location.href);
  if (left) url.searchParams.set(LEFT, "1");
  else url.searchParams.delete(LEFT);
  window.history.replaceState(null, "", url);
}

/** Counts this on the admin page. Nothing waits for it. A random code, kept for a day, avoids counting someone twice. */
function tell(what: "visit" | "follow" | "yes") {
  if (navigator.webdriver) return; // a program, not a person
  try {
    if (!/(^|; )visitor=/.test(document.cookie)) {
      const code = Math.random().toString(36).slice(2) + Date.now().toString(36);
      document.cookie = `visitor=${code}; path=/; max-age=86400; samesite=lax`;
    }
    navigator.sendBeacon("/seen", new URLSearchParams({ what, from: document.referrer }));
  } catch {}
}

/** When this window left the resources, so the Back button returns to them. */
const OPENED = "resources-left";
const HALF_HOUR = 30 * 60 * 1000;

/** True after pressing Back from a guide. A reload or a new visit starts at the first page. */
function cameBack() {
  try {
    const leftAt = Number(sessionStorage.getItem(OPENED));
    sessionStorage.removeItem(OPENED);
    const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return visit?.type === "back_forward" && Date.now() - leftAt < HALF_HOUR;
  } catch {
    return false; // Storage is switched off in this browser.
  }
}

type Props = {
  /** The account to follow on the first page; empty skips that page. */
  instagram: string;
  heading: React.ReactNode;
  /** The resources, which slide in after the first page. */
  children: React.ReactNode;
};

export function Slides({ instagram, heading, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resources = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<"welcome" | "sliding" | "resources">(instagram ? "welcome" : "resources");

  // Coming back from Instagram is a reload, a restored page or a switch between apps, depending on the browser.
  function ask() {
    const left = new URLSearchParams(window.location.search).has(LEFT);
    if (left && document.visibilityState === "visible" && !dialog.current?.open) dialog.current?.showModal();
  }

  // Some in-app browsers open a guide in this same window instead of a new one.
  useEffect(() => {
    if (cameBack()) setStep("resources");
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has(LEFT)) return;
    // Browsers can load a page before anyone looks at it.
    const look = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", look);
      tell("visit");
    };
    document.addEventListener("visibilitychange", look);
    look();
    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  useEffect(() => {
    if (step === "welcome") return;
    const leave = () => {
      try {
        sessionStorage.setItem(OPENED, String(Date.now()));
      } catch {}
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [step]);

  useEffect(() => {
    if (step !== "welcome") return;
    ask();
    window.addEventListener("pageshow", ask);
    window.addEventListener("focus", ask);
    document.addEventListener("visibilitychange", ask);
    return () => {
      window.removeEventListener("pageshow", ask);
      window.removeEventListener("focus", ask);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [step]);

  useEffect(() => {
    if (step === "sliding") resources.current?.focus({ preventScroll: true });
  }, [step]);

  function follow() {
    tell("follow");
    setLeft(true);
    // Some in-app browsers show the profile on top of this page without telling it.
    setTimeout(ask, 4000);
  }

  function yes() {
    tell("yes");
    dialog.current?.close();
    setLeft(false);
    window.scrollTo(0, 0);
    setStep(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "resources" : "sliding");
  }

  return (
    <div className="slides" data-step={step}>
      {step !== "resources" && (
        <div className="welcome" inert={step === "sliding"}>
          <main>
            {heading}
            <a className="button primary follow" href={`https://www.instagram.com/${instagram}/`} onClick={follow}>
              Follow along on Instagram <ArrowOutIcon />
            </a>
            <p className="follow-note">Follow along so you never miss new guides, prompts, strategies and resources.</p>
          </main>

          <dialog
            ref={dialog}
            className="sheet"
            aria-labelledby="followed-title"
            onClose={() => setLeft(false)}
            onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
          >
            <div className="sheet-body followed">
              {/* Takes the focus when the popup opens, so it is read out first. */}
              <h2 id="followed-title" tabIndex={-1}>Did you follow @{instagram}?</h2>
              <p>Tap yes to open your free resources.</p>
              <button className="button primary" type="button" onClick={yes}>
                Yes, I followed
              </button>
              <button className="text-button" type="button" onClick={() => dialog.current?.close()}>
                Not yet
              </button>
            </div>
          </dialog>
        </div>
      )}
      {step !== "welcome" && (
        <div
          className="resources-slide"
          ref={resources}
          tabIndex={-1}
          onAnimationEnd={(event) => event.target === event.currentTarget && setStep("resources")}
        >
          {children}
        </div>
      )}
    </div>
  );
}
