import { NextResponse, type NextRequest } from "next/server";
import { getLink, getSettings } from "@/lib/store";

/** Opens a guide. A share link shows the first page before that, on every visit. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [link, { instagram }] = await Promise.all([getLink(id), getSettings()]);
  if (!link) return NextResponse.redirect(new URL("/", request.url));
  if (instagram && !request.nextUrl.searchParams.has("followed")) {
    return NextResponse.redirect(new URL(`/?link=${encodeURIComponent(id)}`, request.url));
  }
  return NextResponse.redirect(link.url);
}
