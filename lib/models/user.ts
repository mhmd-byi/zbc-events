import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    permissions: [String],
    // All events, including ones made later. Otherwise only those listed.
    allEvents: { type: Boolean, default: false },
    eventIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Event" }],
    // Raised when the password changes, which ends older sign-ins.
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const UserModel =
  (mongoose.models.User as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("User", schema);
