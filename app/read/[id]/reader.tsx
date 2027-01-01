"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";

/** Shows a PDF as pictures of its pages, with the links in it. */
export function Reader({ url }: { url: string }) {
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

  if (failed) return <p role="alert">This document can&apos;t be shown here. Tap Download to open it.</p>;
  if (!pdf) return <p role="status">Opening the document…</p>;
  return Array.from({ length: pdf.document.numPages }, (_, index) => (
    <Page key={index} pdf={pdf.document} number={index + 1} firstRatio={pdf.ratio} />
  ));
}

type PageLink = { url: string; style: React.CSSProperties };

function Page({ pdf, number, firstRatio }: { pdf: PDFDocumentProxy; number: number; firstRatio: number }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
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
        cancel = () => task.cancel();
        await task.promise;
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

  return (
    <div ref={box} className="reader-page" style={{ aspectRatio: ratio }}>
      <canvas ref={canvas} role="img" aria-label={`Page ${number} of ${pdf.numPages}`} />
      {links.map((link, index) => (
        <a key={index} href={link.url} target="_blank" rel="noopener" aria-label={link.url} style={link.style} />
      ))}
    </div>
  );
}
