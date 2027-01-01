import "server-only";
import { randomBytes } from "node:crypto";
import { BlobNotFoundError, del, head } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { fileType, MAX_FILE_BYTES, type Doc } from "./links";

/** Permission to store one document, for half an hour. Its folder has a random name, so nobody can guess the address. */
export async function allowUpload(name: string) {
  const ending = name.split(".").pop()!.toLowerCase();
  const title = name
    .slice(0, -ending.length - 1)
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}()_-]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  const path = `${randomBytes(9).toString("base64url")}/${[...(title || "document")].slice(0, 80).join("")}.${ending}`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname: path,
    allowedContentTypes: [fileType(name)!.type],
    maximumSizeInBytes: MAX_FILE_BYTES,
    addRandomSuffix: false,
    validUntil: Date.now() + 30 * 60 * 1000,
  });
  return { path, token };
}

/** The document at this address, or null when it isn't in this site's storage. */
export async function findDocument(address: string): Promise<Doc | null> {
  try {
    const { url, pathname, size } = await head(address);
    return { url, name: pathname.split("/").pop()!, size };
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
}

export async function removeDocument(file: Doc) {
  try {
    await del(file.url);
  } catch (error) {
    // The guide is already changed, so a leftover file is no reason to show an error.
    console.error("Couldn't delete a document.", error);
  }
}
