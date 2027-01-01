"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_ZOOM, MIN_ZOOM, type Frame } from "@/lib/links";
import { frameStyle } from "../cover";
import { MinusIcon, PlusIcon } from "../icons";

const STEP = 1.25;
export const WHOLE_PHOTO: Frame = { zoom: 1, x: 0, y: 0 };

type Props = {
  src: string;
  frame: Frame;
  onChange: (change: (frame: Frame) => Frame) => void;
};

/** A square frame, exactly as on the user page, in which the photo can be moved and zoomed. */
export function PhotoEditor({ src, frame, onChange }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  /** Width of the photo divided by its height. */
  const [ratio, setRatio] = useState(1);

  /** Keeps a zoomed photo over the whole frame, and a small one inside it. */
  function place({ zoom, x, y }: Frame): Frame {
    const limit = (side: number) => Math.abs(side * zoom - 1) / 2;
    const within = (value: number, max: number) => Math.min(max, Math.max(-max, value));
    return { zoom, x: within(x, limit(Math.min(1, ratio))), y: within(y, limit(Math.min(1, 1 / ratio))) };
  }

  /** Zooms while the given point, measured from the middle of the frame, stays where it is. */
  function zoomTo(from: Frame, wanted: number, x = 0, y = 0): Frame {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, wanted));
    const change = zoom / from.zoom;
    return place({ zoom, x: x - (x - from.x) * change, y: y - (y - from.y) * change });
  }

  const point = (event: { clientX: number; clientY: number }) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width - 0.5, y: (event.clientY - box.top) / box.height - 0.5 };
  };

  function down(event: React.PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, point(event));
  }

  function move(event: React.PointerEvent) {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const now = point(event);
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, now);
    if (other) {
      const distance = (a: { x: number; y: number }) => Math.max(0.02, Math.hypot(a.x - other.x, a.y - other.y));
      const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      const moved = { x: (now.x - before.x) / 2, y: (now.y - before.y) / 2 };
      onChange((old) =>
        zoomTo(
          { ...old, x: old.x + moved.x, y: old.y + moved.y },
          (old.zoom * distance(now)) / distance(before),
          middle.x,
          middle.y,
        ),
      );
    } else {
      onChange((old) => place({ ...old, x: old.x + now.x - before.x, y: old.y + now.y - before.y }));
    }
  }

  const up = (event: React.PointerEvent) => fingers.current.delete(event.pointerId);

  function keys(event: React.KeyboardEvent) {
    const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [0, 0];
    if (!x && !y) return;
    event.preventDefault();
    onChange((old) => place({ ...old, x: old.x + x * 0.02, y: old.y + y * 0.02 }));
  }

  // Pinching on a laptop's touchpad arrives as a wheel event with Ctrl. Plain scrolling still scrolls the form.
  useEffect(() => {
    const element = stage.current!;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const { x, y } = point(event);
      onChange((old) => zoomTo(old, old.zoom * Math.exp(-event.deltaY / 100), x, y));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  });

  return (
    <div className="photo-editor">
      <div
        ref={stage}
        className="cover stage"
        role="group"
        tabIndex={0}
        aria-label="Photo position. Use the arrow keys to move the photo."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={keys}
      >
        <img
          src={src}
          alt="Photo preview"
          draggable={false}
          style={frameStyle(frame)}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setRatio(naturalWidth / naturalHeight || 1)}
        />
      </div>
      <p className="hint">Drag the photo to move it. Pinch or use the slider to zoom.</p>
      <div className="zoom">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={frame.zoom <= MIN_ZOOM}
          onClick={() => onChange((old) => zoomTo(old, old.zoom / STEP))}
        >
          <MinusIcon />
        </button>
        {/* Each step doubles or halves the size, so both directions feel the same. */}
        <input
          type="range"
          aria-label="Zoom"
          aria-valuetext={`${Math.round(frame.zoom * 100)}%`}
          min={Math.log2(MIN_ZOOM)}
          max={Math.log2(MAX_ZOOM)}
          step="any"
          value={Math.log2(frame.zoom)}
          onChange={(event) => {
            const zoom = 2 ** Number(event.target.value);
            onChange((old) => zoomTo(old, zoom));
          }}
        />
        <button
          type="button"
          aria-label="Zoom in"
          disabled={frame.zoom >= MAX_ZOOM}
          onClick={() => onChange((old) => zoomTo(old, old.zoom * STEP))}
        >
          <PlusIcon />
        </button>
      </div>
      <div className="photo-actions">
        <button className="text-button" type="button" onClick={() => onChange(() => WHOLE_PHOTO)}>
          Whole photo
        </button>
        <button
          className="text-button"
          type="button"
          onClick={() => onChange(() => zoomTo(WHOLE_PHOTO, Math.max(ratio, 1 / ratio)))}
        >
          Fill the frame
        </button>
      </div>
      <input type="hidden" name="zoom" value={frame.zoom.toFixed(4)} />
      <input type="hidden" name="x" value={frame.x.toFixed(4)} />
      <input type="hidden" name="y" value={frame.y.toFixed(4)} />
    </div>
  );
}
