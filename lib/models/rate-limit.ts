import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});

// MongoDB removes a counter once its time is over.
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitModel =
  (mongoose.models.RateLimit as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("RateLimit", schema);
