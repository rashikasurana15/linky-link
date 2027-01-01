import Link from "next/link";
import { ALL_TIME, getStats, PERIODS, type Ranked } from "@/lib/stats";
import { Chart } from "./chart";

export async function Visitors({ days }: { days: number }) {
  const { today, totals, bars, guides, sources, countries } = await getStats(days);
  const [unit, labelEvery] =
    days === ALL_TIME ? ["month", Math.ceil(bars.length / 2)] : days > 31 ? ["week", 6] : ["day", days > 7 ? 10 : 1];
  const share = (count: number) =>
    totals.visit ? `${Math.min(100, Math.round((count / totals.visit) * 100))}% of visitors` : "";

  return (
    <>
      <nav className="tabs periods" aria-label="Period">
        {PERIODS.map((period) => (
          <Link
            key={period.days}
            href={`?show=visitors&days=${period.days}`}
            aria-current={period.days === days ? "page" : undefined}
            scroll={false}
          >
            {period.name}
          </Link>
        ))}
      </nav>

      <dl className="tiles">
        <Tile name="Visitors" count={totals.visit} note={`${number(today)} today`} />
        <Tile name="Tapped Follow" count={totals.follow} note={share(totals.follow)} />
        <Tile name="Said yes" count={totals.yes} note={share(totals.yes)} />
        <Tile name="Guides opened" count={totals.open} />
      </dl>

      {totals.visit === 0 ? (
        <p className="empty card">No visitors in this time yet. The graph appears after the first one.</p>
      ) : (
        <section className="card">
          <h2>Visitors per {unit}</h2>
          <Chart key={days} bars={bars} every={labelEvery} />
        </section>
      )}

      <RankedList title="Guides people opened" rows={guides} />
      <div className="card-pair">
        <RankedList title="Where they came from" rows={sources} />
        <RankedList title="Countries" rows={countries} />
      </div>

      <p className="hint">
        Each person counts once a day, so someone who comes back the next day counts again. Days start at midnight in
        India. Your own visits don&apos;t count while you are logged in on this device. No names or personal details are
        kept.
      </p>
    </>
  );
}

const number = (value: number) => value.toLocaleString("en");

function Tile({ name, count, note }: { name: string; count: number; note?: string }) {
  return (
    <div className="card">
      <dt>{name}</dt>
      <dd>
        <strong>{number(count)}</strong>
        {note && <span>{note}</span>}
      </dd>
    </div>
  );
}

const MOST = 10;

function RankedList({ title, rows }: { title: string; rows: Ranked }) {
  if (rows.length === 0) return null;
  const rest = rows.slice(MOST).reduce((sum, row) => sum + row.count, 0);
  const shown = rest ? [...rows.slice(0, MOST), { name: "All others", count: rest }] : rows;
  const most = Math.max(...shown.map((row) => row.count));
  return (
    <section className="card">
      <h2>{title}</h2>
      <ol className="ranked">
        {shown.map((row, index) => (
          <li key={index}>
            <span>{row.name}</span>
            <strong>{number(row.count)}</strong>
            <span className="ranked-bar" style={{ width: `${(row.count / most) * 100}%` }} />
          </li>
        ))}
      </ol>
    </section>
  );
}
