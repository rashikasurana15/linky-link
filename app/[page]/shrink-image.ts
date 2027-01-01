import { MAX_COVER_BYTES } from "@/lib/links";

const MAX_SIDE = 1200;

/** Turns any picture the browser can open into a JPEG small enough to store. */
export async function shrinkImage(file: File): Promise<File> {
  const picture = await createImageBitmap(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  for (let quality = 0.86; ; quality = Math.max(0.6, quality - 0.08), scale *= quality > 0.6 ? 1 : 0.8) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (!blob) throw new Error("The browser could not convert this image.");
    if (blob.size <= MAX_COVER_BYTES) {
      return new File([blob], "cover.jpg", { type: "image/jpeg" });
    }
  }
}
