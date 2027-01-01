import { count } from "@/lib/stats";

/** The first page tells when it is opened, and when someone taps "Follow" or "Yes". */
export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  const data = await request.formData().catch(() => null);
  const what = data?.get("what");
  if ((!site || site === "same-origin") && (what === "visit" || what === "follow" || what === "yes")) {
    await count(what, request.headers, String(data!.get("from") ?? "").slice(0, 500));
  }
  return new Response(null, { status: 204 });
}
