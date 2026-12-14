import "server-only";
import { isValidObjectId } from "mongoose";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { connectDb } from "@/lib/db";
import { UserModel } from "@/lib/models/user";
import {
  type Access,
  can,
  type Permission,
  permissionIds,
} from "@/lib/permissions";
import {
  createSessionToken,
  readSession,
  SESSION_COOKIE,
  SESSION_DAYS,
} from "@/lib/session";

/** The sign-in set in .env.local. It may do everything and cannot be edited. */
export const MAIN_ADMIN = "admin";

export type CurrentUser = Access & {
  id: string;
  isMain: boolean;
};

/**
 * Who is signed in. Call in every admin data read and server action. Their
 * access is read from the database each time, so changes apply at once.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await readSession(token);

  if (session?.userId === MAIN_ADMIN) {
    return {
      id: MAIN_ADMIN,
      isMain: true,
      permissions: [...permissionIds],
      allEvents: true,
      eventIds: [],
    };
  }
  if (session && isValidObjectId(session.userId)) {
    await connectDb();
    const user = await UserModel.findById(session.userId).lean();
    if (user && user.sessionVersion === session.version) {
      return {
        id: session.userId,
        isMain: false,
        permissions: user.permissions as Permission[],
        allEvents: user.allEvents ?? false,
        eventIds: user.eventIds.map(String),
      };
    }
  }
  redirect("/admin/login");
});

export async function allowed(permission: Permission, eventId?: string) {
  return can(await requireUser(), permission, eventId);
}

/** For pages and data reads: "not found" for someone who may not. */
export async function requirePermission(
  permission: Permission,
  eventId?: string,
) {
  const user = await requireUser();
  if (!can(user, permission, eventId)) notFound();
  return user;
}

export async function createSession(userId: string, version = 0) {
  const token = await createSessionToken(userId, version);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
