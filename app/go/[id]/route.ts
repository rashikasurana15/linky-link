import { NextResponse, type NextRequest } from "next/server";
import { rememberFollowed, saidFollowed } from "@/lib/followed";
import { getLink, getSettings } from "@/lib/store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [link, { instagram }] = await Promise.all([getLink(id), getSettings()]);
  if (!link) return NextResponse.redirect(new URL("/", request.url));

  if (instagram && request.nextUrl.searchParams.has("followed")) {
    await rememberFollowed(instagram);
  } else if (instagram && !(await saidFollowed(instagram))) {
    return NextResponse.redirect(new URL(`/?link=${encodeURIComponent(id)}`, request.url));
  }
  return NextResponse.redirect(link.url);
}
