import "server-only";
import { randomBytes } from "node:crypto";
import { AwsClient } from "aws4fetch";
import { connection } from "next/server";
import { MAX_FILE_BYTES, uploadTypes } from "@/lib/files";

// Files live in a private Cloudflare R2 bucket and are only served through this
// app, which decides who may see them.
async function request(key: string, init?: RequestInit) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } =
    process.env;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET
  ) {
    throw new Error("File storage is not set up: add the R2_ settings");
  }

  const client = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
    retries: 2,
  });
  return client.fetch(
    `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}/${key}`,
    init,
  );
}

export type StoredFile = {
  key: string;
  bytes: Uint8Array<ArrayBuffer>;
  type: string;
};

export async function putFile({ key, bytes, type }: StoredFile) {
  const response = await request(key, {
    method: "PUT",
    body: bytes,
    headers: {
      "Content-Type": type,
      // Next's fetch passes the body on as a stream, which is sent without a
      // length, and R2 refuses such an upload (411 Length Required).
      "Content-Length": String(bytes.byteLength),
    },
  });
  if (!response.ok) {
    throw new Error(`R2 refused the upload (${response.status})`);
  }
}

/** Never throws: a file left behind does no harm. */
export async function deleteFiles(keys: (string | null | undefined)[]) {
  for (const key of keys) {
    if (!key) continue;
    try {
      await request(key, { method: "DELETE" });
    } catch (error) {
      console.error(error);
    }
  }
}

export async function serveFile(key: string, cacheControl: string) {
  // Signing uses the current time, so this must not run ahead of a request.
  await connection();
  const stored = await request(key);
  if (!stored.ok) return new Response("Not found", { status: 404 });

  const type =
    stored.headers.get("content-type") ?? "application/octet-stream";
  return new Response(stored.body, {
    headers: {
      "Content-Type": type,
      // A PDF can carry scripts, so it is downloaded rather than opened here.
      "Content-Disposition": type.startsWith("image/")
        ? "inline"
        : "attachment",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": cacheControl,
    },
  });
}

// What a file really is, from its first bytes. Names and browsers can lie.
const signatures = [
  { type: "image/jpeg", extension: "jpg", at: 0, bytes: [0xff, 0xd8, 0xff] },
  { type: "image/png", extension: "png", at: 0, bytes: [0x89, 0x50, 0x4e, 0x47] },
  { type: "image/webp", extension: "webp", at: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  { type: "application/pdf", extension: "pdf", at: 0, bytes: [0x25, 0x50, 0x44, 0x46] },
];

/** Checks a file sent by a browser. */
export async function readUpload(file: unknown, allowed = uploadTypes) {
  if (!(file instanceof File)) return { error: "Attach the file again" };
  if (file.size > MAX_FILE_BYTES) return { error: "Choose a file up to 4 MB" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = signatures.find(
    (signature) =>
      allowed.includes(signature.type) &&
      signature.bytes.every((byte, i) => bytes[signature.at + i] === byte),
  );
  if (!kind) {
    return {
      error: allowed.includes("application/pdf")
        ? "Upload a PDF, JPG, PNG or WEBP file"
        : "Upload a JPG, PNG or WEBP image",
    };
  }
  return {
    bytes,
    type: kind.type,
    name: file.name.slice(0, 200),
    // Random, so one file's address says nothing about another's.
    fileName: `${randomBytes(16).toString("hex")}.${kind.extension}`,
  };
}
