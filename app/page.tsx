import type { Metadata } from "next";
import { saidFollowed } from "@/lib/followed";
import { DEFAULT_SETTINGS } from "@/lib/links";
import { getLinks, getSettings, storeReady } from "@/lib/store";
import { Library } from "./library";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { name, intro } = storeReady ? await getSettings() : DEFAULT_SETTINGS;
  const title = `${name.replace(/\.$/, "")} | Free resources`;
  return { title, description: intro, openGraph: { title, description: intro } };
}

export default async function UserPage({
  searchParams,
}: {
  searchParams: Promise<{ link?: string | string[] }>;
}) {
  const [links, settings, { link: requested }] = await Promise.all([
    storeReady ? getLinks() : [],
    storeReady ? getSettings() : DEFAULT_SETTINGS,
    searchParams,
  ]);
  const { name, eyebrow, headline, intro, instagram } = settings;
  const locked = instagram !== "" && !(await saidFollowed(instagram));

  return (
    <div className="page">
      <header className="masthead">
        <span className="wordmark">{name}</span>
        <span className="caps">Free resources</span>
      </header>
      <main>
        <section className="hero">
          {eyebrow && <p className="eyebrow caps">{eyebrow}</p>}
          <h1>{headline}</h1>
          {intro && <p className="intro">{intro}</p>}
        </section>
        <Library
          items={links.map(({ url, createdAt, ...item }) => item)}
          follow={locked ? instagram : null}
          requested={typeof requested === "string" ? requested : undefined}
        />
      </main>
      {instagram && (
        <footer className="footer">
          Follow{" "}
          <a href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noopener">
            @{instagram}
          </a>{" "}
          for more resources.
        </footer>
      )}
    </div>
  );
}
