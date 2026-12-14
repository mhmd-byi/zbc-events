"use server";

import { createSession, requireUser } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { UserModel } from "@/lib/models/user";
import { checkPassword, hashPassword } from "@/lib/password";
import { overLimit, resetLimit } from "@/lib/rate-limit";
import { passwordChangeSchema } from "@/lib/user-schema";

export async function changePassword(
  input: unknown,
): Promise<{ error?: string }> {
  const user = await requireUser();
  if (user.isMain) {
    return { error: "The main admin password is set in .env.local" };
  }
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const attempts = `password:${user.id}`;
  if (await overLimit(attempts, 5, 15)) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }

  await connectDb();
  const found = await UserModel.findById(user.id).lean();
  if (
    !found ||
    !(await checkPassword(parsed.data.current, found.passwordHash))
  ) {
    return { error: "The current password is wrong" };
  }
  const sessionVersion = found.sessionVersion + 1;
  await UserModel.updateOne(
    { _id: user.id },
    {
      passwordHash: await hashPassword(parsed.data.password),
      sessionVersion,
    },
  );
  await resetLimit(attempts, 15);
  // Sign-ins made with the old password end. This one carries on.
  await createSession(user.id, sessionVersion);
  return {};
}
