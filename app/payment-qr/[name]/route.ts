import { serveFile } from "@/lib/storage";

/** The organizers' payment QR images are shown to people who have to pay. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/payment-qr/[name]">,
) {
  const { name } = await params;
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  // A new image gets a new name, so a browser may keep this one.
  return serveFile(`payment-qr/${name}`, "public, max-age=31536000, immutable");
}
