"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, deleteSession } from "@/lib/auth";
import {
  clientIp,
  forgiveAttempt,
  overLimit,
  resetLimit,
} from "@/lib/rate-limit";

const credentials = z.object({ email: z.string(), password: z.string() });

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

  const emailOk = matches(
    parsed.data.email.trim().toLowerCase(),
    ADMIN_EMAIL.toLowerCase(),
  );
  const passwordOk = matches(parsed.data.password, ADMIN_PASSWORD);
  if (!emailOk || !passwordOk) return { error: "Wrong email or password" };

  await resetLimit(mine, 15);
  await forgiveAttempt(everyone, 15);
  await createSession();
  return {};
}

export async function logout() {
  await deleteSession();
  redirect("/admin/login");
}
