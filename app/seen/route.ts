import { count } from "@/lib/stats";

/** The first page tells when it is opened, and when someone taps "Follow" or "Yes". */
export async function POST(request: Request) {
  const { headers } = request;
  const site = headers.get("sec-fetch-site");
  const origin = headers.get("origin") ?? "";
  // Older browsers only send the origin.
  const fromHere = site ? site === "same-origin" : URL.canParse(origin) && new URL(origin).host === headers.get("host");
  const data = await request.formData().catch(() => null);
  const what = data?.get("what");
  if (fromHere && (what === "visit" || what === "follow" || what === "yes")) {
    await count(what, headers, String(data!.get("from") ?? "").slice(0, 500));
  }
  return new Response(null, { status: 204 });
}
