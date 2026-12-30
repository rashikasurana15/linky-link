import type { Metadata, Viewport } from "next";
import { Fragment } from "react";
import { saidFollowed } from "@/lib/followed";
import { DEFAULT_SETTINGS } from "@/lib/links";
import { getLinks, getSettings, storeReady } from "@/lib/store";
import { ArrowOutIcon } from "./icons";
import { Library } from "./library";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#4a0929" };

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
  const profile = `https://www.instagram.com/${instagram}/`;
  const locked = instagram !== "" && !(await saidFollowed(instagram));

  return (
    <div className="page">
      <header className="masthead">
        <span className="wordmark">{name}</span>
        <span className="caps">Free resources</span>
      </header>
      <main>
        <Library
          items={links.map(({ url, createdAt, ...item }) => item)}
          follow={locked ? instagram : null}
          requested={typeof requested === "string" ? requested : undefined}
        >
          <div className="hero-text">
            {eyebrow && <p className="caps">{eyebrow}</p>}
            <h1>
              {/* Lines break between phrases, not inside them. */}
              {headline.split(/(?<=[,.]) /).map((phrase, index) => (
                <Fragment key={index}>
                  {index > 0 && " "}
                  <span>{phrase}</span>
                </Fragment>
              ))}
            </h1>
            {intro && <p className="intro">{intro}</p>}
            {instagram && (
              <>
                <a className="button light caps" href={profile} target="_blank" rel="noopener">
                  Follow along on Instagram <ArrowOutIcon />
                </a>
                <p className="hero-note">
                  Follow @{instagram} to stay updated with new resources, actionable strategies and more ways to grow.
                </p>
              </>
            )}
          </div>
        </Library>
      </main>
      <footer className="footer">
        <span className="wordmark">{name}</span>
        {instagram && (
          <a href={profile} target="_blank" rel="noopener">
            @{instagram}
          </a>
        )}
      </footer>
    </div>
  );
}
