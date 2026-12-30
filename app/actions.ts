"use server";

import { rememberFollowed } from "@/lib/followed";
import { getSettings } from "@/lib/store";

/** The visitor tapped "Yes, I followed": next time they start at the resources. */
export async function sayFollowed() {
  const { instagram } = await getSettings();
  if (instagram) await rememberFollowed(instagram);
}
