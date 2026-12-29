import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";
import { eventStatuses } from "@/lib/event-schema";

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    // The long "About this event" text, as cleaned HTML from the editor.
    about: { type: String, default: "" },
    venue: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    capacity: { type: Number, default: null },
    registrationClosesAt: { type: Date, default: null },
    requiresApproval: { type: Boolean, default: false },
    // Rupees per person, or null when free. Paid to this UPI ID.
    fee: { type: Number, default: null },
    upiId: { type: String, default: "" },
    // File name of the payment QR image in storage, or "".
    paymentQr: { type: String, default: "" },
    // File name of the banner image in storage, or "".
    banner: { type: String, default: "" },
    // Confirmed and pending registrations. Changed only by lib/registrations.ts.
    seatsTaken: { type: Number, default: 0 },
    // Validated by registrationFormSchema before it is saved.
    registrationForm: { type: mongoose.Schema.Types.Mixed, default: null },
    // Shown on the public event page.
    announcements: [
      {
        message: { type: String, required: true },
        postedAt: { type: Date, default: Date.now },
      },
    ],
    // Validated like the registration form. null means the starting form.
    feedbackForm: { type: mongoose.Schema.Types.Mixed, default: null },
    feedbackOpen: { type: Boolean, default: false },
    feedbackNames: { type: Boolean, default: false },
    status: {
      type: String,
      enum: eventStatuses,
      default: "draft",
      required: true,
    },
  },
  { timestamps: true },
);

export const EventModel =
  (mongoose.models.Event as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("Event", schema);
