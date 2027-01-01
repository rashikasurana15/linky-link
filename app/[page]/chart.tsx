"use client";

import { useState } from "react";
import type { Bar } from "@/lib/stats";

const number = (value: number) => value.toLocaleString("en");
const short = (value: number) =>
  value < 10_000 ? number(value) : new Intl.NumberFormat("en", { notation: "compact" }).format(value);
const people = (count: number) => (count === 1 ? "1 visitor" : `${number(count)} visitors`);

/** Round steps of 1, 2 or 5 (times 10, 100 and so on), at most four of them. */
function findStep(most: number) {
  for (let size = 1; ; size *= 10) {
    for (const step of [size, size * 2, size * 5]) if (most <= step * 4) return step;
  }
}

/** Visitors as columns. The last column gets a label, and every one that is a multiple of `every` before it. */
export function Chart({ bars, every }: { bars: Bar[]; every: number }) {
  const [active, setActive] = useState<number | null>(null);
  const most = Math.max(1, ...bars.map((bar) => bar.count));
  const step = findStep(most);
  const top = Math.ceil(most / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, index) => index * step);
  const peak = bars.findLastIndex((bar) => bar.count === most);
  const middle = (index: number) => `${((index + 0.5) / bars.length) * 100}%`;
  const last = bars.length - 1;

  function aim(event: React.PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
    setActive(Math.min(last, Math.max(0, index)));
  }

  function keys(event: React.KeyboardEvent) {
    const from = active ?? last + 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  }

  return (
    <>
      <div className="chart">
        <div className="chart-ticks" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ bottom: `${(tick / top) * 100}%` }}>
              {short(tick)}
            </span>
          ))}
        </div>
        <div
          className="chart-plot"
          role="group"
          tabIndex={0}
          aria-label="Graph of visitors. Use the left and right arrow keys to read each column, or open the table below."
          onPointerDown={aim}
          onPointerMove={aim}
          onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
          onKeyDown={keys}
          onBlur={() => setActive(null)}
        >
          {bars.map((bar, index) => (
            <span key={index} className={index === active ? "chart-slot active" : "chart-slot"} aria-hidden="true">
              <span className="chart-bar" style={{ height: `${(bar.count / top) * 100}%` }} />
            </span>
          ))}
          {active === null && (
            <span className="chart-peak" style={{ left: middle(peak), bottom: `${(most / top) * 100}%` }} aria-hidden="true">
              {short(most)}
            </span>
          )}
          <p
            className="chart-tip"
            role="status"
            hidden={active === null}
            style={{ left: `clamp(4.75rem, ${middle(active ?? 0)}, 100% - 4.75rem)` }}
          >
            {active !== null && (
              <>
                <strong>{people(bars[active].count)}</strong>
                <span>{bars[active].title}</span>
              </>
            )}
          </p>
        </div>
        <div className="chart-days" aria-hidden="true">
          {bars.map(
            (bar, index) =>
              (last - index) % every === 0 && (
                <span key={index} style={index === last && every > 1 ? { right: 0 } : { left: middle(index), translate: "-50%" }}>
                  {bar.label}
                </span>
              ),
          )}
        </div>
      </div>
      <details className="chart-table">
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Visitors</th>
            </tr>
          </thead>
          <tbody>
            {bars.toReversed().map((bar, index) => (
              <tr key={index}>
                <td>{bar.title}</td>
                <td>{number(bar.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
