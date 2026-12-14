import { NextResponse, type NextRequest } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/session";

// Redirects signed-out visitors before an admin page renders. This is a first
// line only: admin data reads and server actions check the session themselves.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.method !== "GET" || pathname === "/admin/login") return;

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!(await isValidSession(token))) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  if (pathname === "/admin") {
    return NextResponse.redirect(new URL("/admin/events", request.url));
  }
}

export const config = {
  matcher: "/admin/:path*",
};
