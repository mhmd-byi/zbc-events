"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, deleteSession, MAIN_ADMIN } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { UserModel } from "@/lib/models/user";
import { checkPassword } from "@/lib/password";
import {
  clientIp,
  forgiveAttempt,
  overLimit,
  resetLimit,
} from "@/lib/rate-limit";

const credentials = z.object({
  email: z.string().max(200),
  password: z.string().max(200),
});

// Compares hashes so the time taken does not reveal how much of a value matched.
function matches(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export async function login(input: unknown) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !SESSION_SECRET) {
    return {
      error:
        "Admin login is not set up. Add ADMIN_EMAIL, ADMIN_PASSWORD and SESSION_SECRET to .env.local.",
    };
  }

  const parsed = credentials.safeParse(input);
  if (!parsed.success) return { error: "Enter your email and password" };

  // Counted before the password is checked, so a burst of guesses cannot slip
  // through. One address gets 5 tries in 15 minutes and everyone together 30,
  // in case addresses are faked or many are used.
  const mine = `login:${await clientIp()}`;
  const everyone = "login:all";
  if (
    (await overLimit(mine, 5, 15)) ||
    (await overLimit(everyone, 30, 15))
  ) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { password } = parsed.data;
  // The main admin from .env.local first, then the users they have made.
  let session = null;
  const emailOk = matches(email, ADMIN_EMAIL.toLowerCase());
  const passwordOk = matches(password, ADMIN_PASSWORD);
  if (emailOk && passwordOk) {
    session = { userId: MAIN_ADMIN, version: 0 };
  } else {
    await connectDb();
    const user = await UserModel.findOne({ email }).lean();
    if ((await checkPassword(password, user?.passwordHash)) && user) {
      session = { userId: String(user._id), version: user.sessionVersion };
    }
  }
  if (!session) return { error: "Wrong email or password" };

  await resetLimit(mine, 15);
  await forgiveAttempt(everyone, 15);
  await createSession(session.userId, session.version);
  return {};
}

export async function logout() {
  await deleteSession();
  redirect("/admin/login");
}
