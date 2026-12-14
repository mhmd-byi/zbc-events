import { allowed } from "@/lib/auth";
import { serveFile } from "@/lib/storage";

/** Files people attached when registering. For organizers only. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/admin/files/[...key]">,
) {
  const key = (await params).key.join("/");
  // The folder name is the event the file belongs to.
  const eventId = /^uploads\/([a-f0-9]{24})\/[a-f0-9]{32}\.\w+$/.exec(key)?.[1];
  if (!eventId || !(await allowed("viewRegistrations", eventId))) {
    return new Response("Not found", { status: 404 });
  }
  return serveFile(key, "private, no-store");
}
