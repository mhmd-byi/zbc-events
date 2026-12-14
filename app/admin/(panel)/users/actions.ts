"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { UserModel } from "@/lib/models/user";
import { hashPassword } from "@/lib/password";
import { can, covers } from "@/lib/permissions";
import { userInputSchema } from "@/lib/user-schema";
import { findManageable } from "@/lib/users";

const denied = { error: "You don't have permission to do that" };

/** Creates a user when id is null, otherwise updates them. */
export async function saveUser(
  id: string | null,
  input: unknown,
): Promise<{ error?: string }> {
  const manager = await requireUser();
  if (!can(manager, "manageUsers")) return denied;
  const parsed = userInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, allEvents, eventIds } = parsed.data;

  const chosen = new Set(parsed.data.permissions);
  if (chosen.has("manageRegistrations")) chosen.add("viewRegistrations");
  const access = {
    permissions: [...chosen],
    allEvents,
    eventIds: allEvents ? [] : eventIds,
  };
  if (!manager.isMain && !covers(manager, access)) {
    return { error: "You can only give out access that you have yourself" };
  }
  if (email === process.env.ADMIN_EMAIL?.toLowerCase()) {
    return { error: "That email belongs to the main admin" };
  }
  if (id === null) {
    if (!password) return { error: "Enter a starting password" };
  } else if (!(await findManageable(manager, id))) {
    return { error: "User not found" };
  }

  await connectDb();
  const data = { name, email, ...access };
  const changed = password
    ? { passwordHash: await hashPassword(password) }
    : null;
  try {
    if (id === null) {
      await UserModel.create({ ...data, ...changed });
    } else {
      // A new password ends the sign-ins made with the old one.
      await UserModel.updateOne(
        { _id: id },
        changed
          ? { $set: { ...data, ...changed }, $inc: { sessionVersion: 1 } }
          : { $set: data },
      );
    }
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return { error: "Someone already has that email" };
    }
    throw error;
  }

  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteUser(id: string): Promise<{ error?: string }> {
  const manager = await requireUser();
  if (!can(manager, "manageUsers")) return denied;
  if (!(await findManageable(manager, id))) return { error: "User not found" };

  await UserModel.deleteOne({ _id: id });
  revalidatePath("/admin", "layout");
  return {};
}
