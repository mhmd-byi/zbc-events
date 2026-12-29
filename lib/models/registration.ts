import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { registrationStatuses } from "@/lib/registration-form";

const schema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    // Named by the ITS number when the form does not ask for a name.
    name: { type: String, required: true },
    // Blank when the form does not ask for it, or the person left it out.
    phone: { type: String, default: "" },
    its: { type: String, required: true },
    email: { type: String, default: "" },
    // Question and option text as they were when the person registered, so
    // later edits to the form do not change what they answered.
    answers: [
      {
        _id: false,
        questionId: String,
        question: String,
        answer: mongoose.Schema.Types.Mixed,
        // Where an attached file is stored. The answer holds its name.
        fileKey: String,
      },
    ],
    status: {
      type: String,
      enum: registrationStatuses,
      default: "waitlist",
      required: true,
    },
    // The fee in rupees when they registered. 0 for a free event.
    amountDue: { type: Number, default: 0 },
    // The UPI reference number they entered after paying, if they did.
    paymentRef: { type: String, default: "" },
    // Where the screenshot of their payment is stored, or "".
    paymentProof: { type: String, default: "" },
    // When they arrived at the event.
    checkedInAt: { type: Date, default: null },
    // Set without saying which answer is theirs.
    gaveFeedback: { type: Boolean, default: false },
    // Registered by the organizer at the door.
    walkIn: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// One registration per ITS number for each event.
schema.index({ eventId: 1, its: 1 }, { unique: true });

export const RegistrationModel =
  (mongoose.models.Registration as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("Registration", schema);
