import type { Metadata } from "next";
import { Fragment } from "react";
import { saidFollowed } from "@/lib/followed";
import { DEFAULT_SETTINGS } from "@/lib/links";
import { getLinks, getSettings, storeReady } from "@/lib/store";
import { Resources } from "./resources";
import { Slides } from "./slides";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { name, intro } = storeReady ? await getSettings() : DEFAULT_SETTINGS;
  const title = `${name.replace(/\.$/, "")} | Free resources`;
  const description = intro.replaceAll("*", "");
  return { title, description, openGraph: { title, description } };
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
  const { name, headline, intro, instagram, call } = settings;
  const items = links
    .map(({ id, title, description, cover, wide }) => ({ id, title, description, cover, wide }))
    // Someone who came through a share link finds that guide first.
    .sort((a, b) => Number(b.id === requested) - Number(a.id === requested));

  return (
    <Slides
      locked={instagram !== "" && !(await saidFollowed(instagram))}
      instagram={instagram}
      call={call}
      heading={
        <>
          <h1>
            {/* Lines break between phrases, not inside them. */}
            {headline.split(/(?<=[,.]) /).map((phrase, index) => (
              <Fragment key={index}>
                {index > 0 && " "}
                <span>
                  <Marked text={phrase} />
                </span>
              </Fragment>
            ))}
          </h1>
          {intro && (
            <p className="intro">
              <Marked text={intro} />
            </p>
          )}
        </>
      }
    >
      <Resources name={name} items={items} />
    </Slides>
  );
}

/** Text where *stars* mark the words that stand out. */
function Marked({ text }: { text: string }) {
  return text
    .split(/\*([^*]+)\*/)
    .map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part));
}
