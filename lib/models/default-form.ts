import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";

// One document: the registration form that new events start with. Validated by
// registrationFormSchema before it is saved.
const schema = new mongoose.Schema(
  { form: { type: mongoose.Schema.Types.Mixed, required: true } },
  { timestamps: true },
);

export const DefaultFormModel =
  (mongoose.models.DefaultForm as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("DefaultForm", schema);
