import "server-only";
import mongoose from "mongoose";

// Kept on globalThis so dev-server reloads reuse one connection.
const globalForDb = globalThis as unknown as {
  mongoosePromise?: Promise<typeof mongoose>;
};

export function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");

  globalForDb.mongoosePromise ??= mongoose.connect(uri).catch((error) => {
    globalForDb.mongoosePromise = undefined;
    throw error;
  });
  return globalForDb.mongoosePromise;
}
