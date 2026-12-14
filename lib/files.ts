// Upload rules shared by the browser and the server.

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
// All files sent together must fit in the server's request limit.
export const MAX_TOTAL_BYTES = 9 * 1024 * 1024;

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const uploadTypes = [...imageTypes, "application/pdf"];

/**
 * Scales a large photo down in the browser before upload, so phone pictures fit
 * the limit. Anything else, or a picture that cannot be read, is returned as is.
 */
export async function shrinkImage(file: File, maxSide = 2000): Promise<File> {
  if (!imageTypes.includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 1_000_000) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d")!;
    // JPEG has no transparency, so see-through areas would turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}
