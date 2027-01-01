import type { Metadata } from "next";
import { Abril_Fatface } from "next/font/google";
import { Fragment } from "react";
import { arrange, DEFAULT_SETTINGS, fileType } from "@/lib/links";
import { getLinks, getOrder, getSettings, storeReady } from "@/lib/store";
import { Resources } from "./resources";
import { Slides } from "./slides";

const display = Abril_Fatface({ subsets: ["latin", "latin-ext"], weight: "400" });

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
  const [links, order, settings, { link: requested }] = await Promise.all([
    storeReady ? getLinks() : [],
    storeReady ? getOrder() : { pinned: [], latest: [] },
    storeReady ? getSettings() : DEFAULT_SETTINGS,
    searchParams,
  ]);
  const { name, headline, intro, instagram } = settings;
  const { pinned, latest } = arrange(links, order);
  const sections = [
    { title: "Viral pins", links: pinned },
    { title: "Latest", links: latest },
  ].map((section) => ({
    title: section.title,
    items: section.links.map(({ url, file, createdAt, ...item }) => ({
      ...item,
      // The addresses stay on the server; the guides open through /go.
      hasLink: url !== "",
      fileKind: file && (fileType(file.name)?.kind ?? "document"),
    })),
  }));
  // Someone who came through a share link finds that guide first.
  const isRequested = (item?: { id: string }) => Number(item?.id === requested);
  for (const { items } of sections) items.sort((a, b) => isRequested(b) - isRequested(a));
  sections.sort((a, b) => isRequested(b.items[0]) - isRequested(a.items[0]));

  return (
    <Slides
      instagram={instagram}
      heading={
        <>
          <h1 className={display.className} data-short={isShort(headline) || undefined}>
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
      <Resources name={name} sections={sections} />
    </Slides>
  );
}

/** A few short words fill the screen's width; a longer headline gets a smaller size. */
function isShort(headline: string) {
  const plain = headline.replaceAll("*", "");
  return plain.length <= 20 && plain.split(" ").every((word) => word.length <= 9);
}

/** Text where *stars* mark the words that stand out. */
function Marked({ text }: { text: string }) {
  return text
    .split(/\*([^*]+)\*/)
    .map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part));
}
