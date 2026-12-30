"use client";

import { useEffect, useRef, useState } from "react";
import { sayFollowed } from "./actions";
import { ArrowIcon, ArrowOutIcon } from "./icons";

/** Added to the address when someone leaves for Instagram, so it survives a reload on the way back. */
const LEFT = "back";

function setLeft(left: boolean) {
  const url = new URL(window.location.href);
  if (left) url.searchParams.set(LEFT, "1");
  else url.searchParams.delete(LEFT);
  window.history.replaceState(null, "", url);
}

type Props = {
  /** True until the visitor says they followed. */
  locked: boolean;
  instagram: string;
  call: string;
  heading: React.ReactNode;
  /** The resources, which slide in after the first page. */
  children: React.ReactNode;
};

export function Slides({ locked, instagram, call, heading, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resources = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<"welcome" | "sliding" | "resources">(locked ? "welcome" : "resources");

  // Coming back from Instagram is a reload, a restored page or a switch between apps, depending on the browser.
  function ask() {
    const left = new URLSearchParams(window.location.search).has(LEFT);
    if (left && document.visibilityState === "visible" && !dialog.current?.open) dialog.current?.showModal();
  }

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
    setLeft(true);
    // Some in-app browsers show the profile on top of this page without telling it.
    setTimeout(ask, 4000);
  }

  function yes() {
    dialog.current?.close();
    setLeft(false);
    // Not saved, for example offline: they can go on, and are asked again next time.
    sayFollowed().catch(() => {});
    window.scrollTo(0, 0);
    setStep(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "resources" : "sliding");
  }

  return (
    <div className="slides" data-step={step}>
      {step !== "resources" && (
        <div className="welcome" inert={step === "sliding"}>
          <p className="topline">Free resources</p>
          <main>
            {heading}
            <a className="button primary follow" href={`https://www.instagram.com/${instagram}/`} onClick={follow}>
              Follow along on Instagram <ArrowOutIcon />
            </a>
            <p className="follow-note">Follow along so you never miss new guides, prompts, strategies and resources.</p>
            {call && (
              <div className="call">
                <p>Want a detailed analysis of your brand, or help with your marketing?</p>
                <a href={call} target="_blank" rel="noopener">
                  Book a call <ArrowIcon />
                </a>
              </div>
            )}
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
