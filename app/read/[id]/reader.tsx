"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { DownloadIcon } from "@/app/icons";
import type { Doc } from "@/lib/links";

/** Shows a PDF with its text and links, and a button to download it. */
export function Reader({ file }: { file: Doc }) {
  const { url } = file;
  const [pdf, setPdf] = useState<{ document: PDFDocumentProxy; ratio: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let close = () => {};
    async function open() {
      const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      if (stopped) return;
      GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
      const loading = getDocument({
        url,
        cMapUrl: "/pdf/cmaps/",
        standardFontDataUrl: "/pdf/standard_fonts/",
        wasmUrl: "/pdf/wasm/",
      });
      close = () => void loading.destroy();
      const document = await loading.promise;
      const { width, height } = (await document.getPage(1)).getViewport({ scale: 1 });
      if (!stopped) setPdf({ document, ratio: width / height });
    }
    open().catch(() => !stopped && setFailed(true));
    return () => {
      stopped = true;
      close();
    };
  }, [url]);

  return (
    <>
      {failed ? (
        <p role="alert">
          This document can&apos;t be shown here. Download it, or <a href={url}>open it on its own</a>.
        </p>
      ) : pdf ? (
        Array.from({ length: pdf.document.numPages }, (_, index) => (
          <Page key={index} pdf={pdf.document} number={index + 1} firstRatio={pdf.ratio} />
        ))
      ) : (
        <p role="status">Opening the document…</p>
      )}
      <Download file={file} pdf={pdf?.document ?? null} failed={failed} />
    </>
  );
}

function Download({ file, pdf, failed }: { file: Doc; pdf: PDFDocumentProxy | null; failed: boolean }) {
  // The browsers inside apps like Instagram often can't save a file.
  const [insideApp, setInsideApp] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [copy, setCopy] = useState<File | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const agent = navigator.userAgent;
    const inApp = /Instagram|FBA[NV]|; wv\)/.test(agent);
    setInsideApp(inApp);
    // On an iPhone, the share sheet has "Save to Files". It needs the whole file before the tap.
    const empty = new File([], "check.pdf", { type: "application/pdf" });
    if (!inApp || !/iPhone|iPad/.test(agent) || !navigator.canShare?.({ files: [empty] }) || failed) {
      setWaiting(false);
      return;
    }
    setWaiting(true);
    let stopped = false;
    pdf
      ?.getData()
      .then((data) => !stopped && setCopy(new File([data as BlobPart], file.name, { type: "application/pdf" })))
      .catch(() => {})
      .finally(() => !stopped && setWaiting(false));
    return () => void (stopped = true);
  }, [file, pdf, failed]);

  function save(event: React.MouseEvent) {
    if (waiting) return event.preventDefault();
    if (copy) {
      event.preventDefault();
      navigator.share({ files: [copy] }).catch((error) => error.name !== "AbortError" && setHelp(true));
    } else if (insideApp) {
      setHelp(true);
    }
  }

  return (
    <div className="reader-bar">
      {help && (
        <p role="status">
          Not saved? Tap the three dots at the top of the screen, open this page in your browser, and tap
          Download PDF there.
        </p>
      )}
      <a className="button primary" href={`${file.url}?download=1`} aria-disabled={waiting || undefined} onClick={save}>
        <DownloadIcon />
        {waiting ? "Getting it ready…" : "Download PDF"}
      </a>
    </div>
  );
}

type PageLink = { url: string; style: React.CSSProperties };

function Page({ pdf, number, firstRatio }: { pdf: PDFDocumentProxy; number: number; firstRatio: number }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(firstRatio);
  const [links, setLinks] = useState<PageLink[]>([]);

  useEffect(() => {
    let clear = () => {};

    function draw() {
      let stopped = false;
      let cancel = () => {};
      clear = () => {
        stopped = true;
        cancel();
        // Pages out of sight are emptied, as a long document would fill a phone's memory.
        if (canvas.current) canvas.current.width = 0;
        text.current?.replaceChildren();
      };
      (async () => {
        const page = await pdf.getPage(number);
        const full = page.getViewport({ scale: 1 });
        const notes = await page.getAnnotations();
        if (stopped) return;
        setRatio(full.width / full.height);
        setLinks(
          notes
            .filter((note) => note.subtype === "Link" && note.url)
            .map(({ url, rect }) => {
              const [x1, y1] = full.convertToViewportPoint(rect[0], rect[1]);
              const [x2, y2] = full.convertToViewportPoint(rect[2], rect[3]);
              const percent = (value: number, of: number) => `${(value / of) * 100}%`;
              return {
                url,
                style: {
                  left: percent(Math.min(x1, x2), full.width),
                  top: percent(Math.min(y1, y2), full.height),
                  width: percent(Math.abs(x2 - x1), full.width),
                  height: percent(Math.abs(y2 - y1), full.height),
                },
              };
            }),
        );
        const sharpness = Math.min(3, Math.max(2, window.devicePixelRatio));
        const viewport = page.getViewport({ scale: (box.current!.clientWidth * sharpness) / full.width });
        canvas.current!.width = viewport.width;
        canvas.current!.height = viewport.height;
        const task = page.render({ canvas: canvas.current!, viewport });
        // Invisible text on top of the picture, so that it can be selected and copied.
        const { TextLayer } = await import("pdfjs-dist/legacy/build/pdf.mjs");
        if (stopped) return task.cancel();
        const layer = new TextLayer({ textContentSource: page.streamTextContent(), container: text.current!, viewport: full });
        cancel = () => {
          task.cancel();
          layer.cancel();
        };
        await Promise.all([task.promise, layer.render()]);
      })().catch((error) => !stopped && console.error(error));
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        clear();
        if (entry.isIntersecting) draw();
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      clear();
    };
  }, [pdf, number]);

  // The text grows with the page, also when a phone is turned.
  useEffect(() => {
    const observer = new ResizeObserver(async ([entry]) => {
      const { width } = (await pdf.getPage(number)).getViewport({ scale: 1 });
      text.current?.style.setProperty("--total-scale-factor", String(entry.contentRect.width / width));
    });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [pdf, number]);

  return (
    <div ref={box} className="reader-page" style={{ aspectRatio: ratio }}>
      <canvas ref={canvas} role="img" aria-label={`Page ${number} of ${pdf.numPages}`} />
      <div ref={text} className="reader-text" />
      {links.map((link, index) => (
        <a key={index} href={link.url} target="_blank" rel="noopener" aria-label={link.url} style={link.style} />
      ))}
    </div>
  );
}
