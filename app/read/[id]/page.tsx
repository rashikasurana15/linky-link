import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fileType } from "@/lib/links";
import { getLink } from "@/lib/store";
import { Reader } from "./reader";

type Props = { params: Promise<{ id: string }> };

async function getPdf({ params }: Props) {
  const link = await getLink((await params).id);
  if (!link?.file || fileType(link.file.name)?.kind !== "PDF") notFound();
  return { title: link.title, file: link.file };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await getPdf(props)).title };
}

export default async function ReadPage(props: Props) {
  const { title, file } = await getPdf(props);
  return (
    <main className="reader">
      <h1>{title}</h1>
      <Reader file={file} />
    </main>
  );
}
