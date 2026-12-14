import { serveFile } from "@/lib/storage";

/** Event banner images are public. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/banners/[name]">,
) {
  const { name } = await params;
  if (!/^[a-f0-9]{32}\.(jpg|png|webp)$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  // A new banner gets a new name, so a browser may keep this one.
  return serveFile(`banners/${name}`, "public, max-age=31536000, immutable");
}
