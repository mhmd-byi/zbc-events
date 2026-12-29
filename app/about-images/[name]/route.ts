import { serveFile } from "@/lib/storage";

/** Pictures in the About text of events are public, like the banners. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/about-images/[name]">,
) {
  const { name } = await params;
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  // A new picture gets a new name, so a browser may keep this one.
  return serveFile(`about/${name}`, "public, max-age=31536000, immutable");
}
