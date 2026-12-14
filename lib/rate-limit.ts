import "server-only";
import { headers } from "next/headers";
import { connectDb } from "@/lib/db";
import { RateLimitModel } from "@/lib/models/rate-limit";

export async function clientIp() {
  const forwarded = (await headers()).get("x-forwarded-for");
  // The last entry is the one the host's proxy added. Earlier ones can be made
  // up by whoever sends the request.
  return forwarded?.split(",").at(-1)?.trim() || "unknown";
}

// Counts are kept in the database, so they hold across server instances and
// restarts. Each period of time has its own counter.
function counterId(key: string, minutes: number) {
  return `${key}:${Math.floor(Date.now() / (minutes * 60_000))}`;
}

/** Counts one attempt. True when that makes more than limit in this period. */
export async function overLimit(key: string, limit: number, minutes: number) {
  await connectDb();
  const counter = await RateLimitModel.findByIdAndUpdate(
    counterId(key, minutes),
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date(Date.now() + minutes * 60_000) },
    },
    { upsert: true, returnDocument: "after" },
  ).lean();
  return counter!.count > limit;
}

/** Takes back one attempt that turned out to be fine. */
export async function forgiveAttempt(key: string, minutes: number) {
  await RateLimitModel.updateOne(
    { _id: counterId(key, minutes) },
    { $inc: { count: -1 } },
  );
}

export async function resetLimit(key: string, minutes: number) {
  await RateLimitModel.deleteOne({ _id: counterId(key, minutes) });
}
