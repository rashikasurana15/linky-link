import { after, NextResponse, type NextRequest } from "next/server";
import { fileType, type Link } from "@/lib/links";
import { count } from "@/lib/stats";
import { getLink, getSettings } from "@/lib/store";

/** Opens a guide. A share link shows the first page before that, on every visit. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = request.nextUrl;
  const link = await getLink(id);
  if (!link) return NextResponse.redirect(new URL("/", request.url));
  if (!searchParams.has("followed") && (await getSettings()).instagram) {
    return NextResponse.redirect(new URL(`/?link=${encodeURIComponent(id)}`, request.url));
  }
  after(() => count(`open:${id}`, request.headers));
  const wantsFile = link.file && (searchParams.has("file") || !link.url);
  return NextResponse.redirect(
    wantsFile ? fileAddress(link, link.file!, request.headers.get("user-agent") ?? "", request.url) : link.url,
  );
}

/** A PDF opens on a page with a download button. Browsers open or save other documents themselves. */
function fileAddress(link: Link, file: NonNullable<Link["file"]>, agent: string, here: string) {
  if (fileType(file.name)?.kind === "PDF") return new URL(`/read/${link.id}`, here);
  // Android's browsers inside apps, like Instagram's, show a blank page for a document.
  const insideApp = /Android/.test(agent) && /; wv\)|Instagram|FBA[NV]/.test(agent);
  return insideApp ? `https://docs.google.com/viewer?url=${encodeURIComponent(file.url)}` : file.url;
}
