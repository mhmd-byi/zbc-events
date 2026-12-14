import "server-only";
import { isValidObjectId, type InferSchemaType, type Types } from "mongoose";
import { type CurrentUser, requirePermission } from "@/lib/auth";
import { formatIst } from "@/lib/datetime";
import { connectDb } from "@/lib/db";
import { listEvents } from "@/lib/events";
import { UserModel } from "@/lib/models/user";
import {
  type Access,
  covers,
  type Permission,
  permissions,
} from "@/lib/permissions";

type UserDoc = InferSchemaType<typeof UserModel.schema> & {
  _id: Types.ObjectId;
};

/** A user without their password hash. */
function toUser(doc: UserDoc) {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    permissions: doc.permissions as Permission[],
    allEvents: doc.allEvents ?? false,
    eventIds: doc.eventIds.map(String),
  };
}

/**
 * Other than the main admin, people manage only those with no more access than
 * their own. Otherwise setting someone's password would be a way to gain it.
 */
function mayManage(manager: CurrentUser, user: Access & { id: string }) {
  return manager.isMain || (user.id !== manager.id && covers(manager, user));
}

/** null when there is no such user, or they are beyond this manager. */
export async function findManageable(manager: CurrentUser, id: string) {
  if (!isValidObjectId(id)) return null;
  await connectDb();
  const doc = await UserModel.findById(id).lean<UserDoc>();
  if (!doc) return null;
  const user = toUser(doc);
  return mayManage(manager, user) ? user : null;
}

export async function listManageableUsers() {
  const manager = await requirePermission("manageUsers");
  await connectDb();
  const docs = await UserModel.find().sort({ name: 1 }).lean<UserDoc[]>();
  return docs.map(toUser).filter((user) => mayManage(manager, user));
}

export async function getManageableUser(id: string) {
  return findManageable(await requirePermission("manageUsers"), id);
}

/** The checkboxes this person can hand out: only what they have themselves. */
export async function getAccessChoices() {
  const manager = await requirePermission("manageUsers");
  const events = await listEvents();
  return {
    permissions: permissions.filter((p) => manager.permissions.includes(p.id)),
    events: events.map((event) => ({
      id: event.id,
      label: `${event.title} (${formatIst(event.startsAt)})`,
    })),
    allEvents: manager.allEvents,
  };
}
