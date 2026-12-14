import "server-only";
import mongoose, { type InferSchemaType, type Model } from "mongoose";

// No link to the registration and no timestamps, so an anonymous answer cannot
// be traced to the person who sent it.
const schema = new mongoose.Schema({
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    required: true,
    index: true,
  },
  // Filled only when the event was recording names and the person was told.
  name: { type: String, default: "" },
  its: { type: String, default: "" },
  answers: [
    {
      _id: false,
      questionId: String,
      question: String,
      answer: mongoose.Schema.Types.Mixed,
    },
  ],
});

export const FeedbackModel =
  (mongoose.models.Feedback as Model<InferSchemaType<typeof schema>>) ??
  mongoose.model("Feedback", schema);
