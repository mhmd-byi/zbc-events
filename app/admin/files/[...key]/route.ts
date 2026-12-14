import { requireAdmin } from "@/lib/auth";
import { serveFile } from "@/lib/storage";

/** Files people attached when registering. For the organizer only. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/admin/files/[...key]">,
) {
  await requireAdmin();
  const key = (await params).key.join("/");
  if (!/^uploads\/[a-f0-9]{24}\/[a-f0-9]{32}\.\w+$/.test(key)) {
    return new Response("Not found", { status: 404 });
  }
  return serveFile(key, "private, no-store");
}
