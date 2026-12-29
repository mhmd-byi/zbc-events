import "server-only";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { connectDb } from "@/lib/db";
import { EventModel } from "@/lib/models/event";
import { FeedbackModel } from "@/lib/models/feedback";
import { RegistrationModel } from "@/lib/models/registration";
import {
  allQuestions,
  answerError,
  answerText,
  otherKey,
  defaultFeedbackForm,
  type RegistrationForm,
  visibleQuestionIds,
} from "@/lib/registration-form";
import { readTicketCode } from "@/lib/tickets";

const answersSchema = z.object({
  answers: z.record(
    z.string(),
    z.union([z.string().max(5000), z.array(z.string().max(100)).max(50)]),
  ),
});

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Saves what someone who attended has to say. Once per person. */
export async function submitFeedback(
  code: string,
  data: unknown,
): Promise<{ error?: string }> {
  const closed = { error: "Feedback is not open for this ticket" };
  const id = readTicketCode(code);
  if (!id || !(data instanceof FormData)) return closed;

  await connectDb();
  const registration = await RegistrationModel.findById(id).lean();
  if (!registration?.checkedInAt || registration.status === "cancelled") {
    return closed;
  }
  const event = await EventModel.findOne({
    _id: registration.eventId,
    status: "published",
    feedbackOpen: true,
  }).lean();
  if (!event) return closed;

  const parsed = answersSchema.safeParse(parseJson(String(data.get("values"))));
  if (!parsed.success) return { error: "Some answers could not be read" };

  const form =
    (event.feedbackForm as RegistrationForm | null) ?? defaultFeedbackForm();
  const visible = visibleQuestionIds(form, parsed.data.answers);
  const answers = [];
  for (const question of allQuestions(form)) {
    if (!visible.has(question.id)) continue;
    const answer = parsed.data.answers[question.id] ?? "";
    const typed = parsed.data.answers[otherKey(question.id)];
    const other = typeof typed === "string" ? typed : "";
    const problem = answerError(question, answer, other);
    if (problem) return { error: `${question.label}: ${problem}` };
    if (answer.length === 0) continue;

    answers.push({
      questionId: question.id,
      question: question.label,
      answer: answerText(question, answer, other),
    });
  }
  if (answers.length === 0) return { error: "Answer at least one question" };

  // Marks the person as having answered, in one step so it happens only once.
  // timestamps: false, or the time of this change would point to their answer.
  const claimed = await RegistrationModel.findOneAndUpdate(
    { _id: id, gaveFeedback: { $ne: true } },
    { gaveFeedback: true },
    { timestamps: false },
  );
  if (!claimed) return { error: "You have already sent your feedback" };

  // Both must agree: the setting now, and what the form told this person.
  const named = event.feedbackNames && data.get("named") === "yes";
  try {
    await FeedbackModel.create({
      eventId: event._id,
      name: named ? registration.name : "",
      its: named ? registration.its : "",
      answers,
    });
  } catch (error) {
    await RegistrationModel.updateOne(
      { _id: id },
      { gaveFeedback: false },
      { timestamps: false },
    );
    throw error;
  }
  return {};
}

const attendedFilter = (eventId: string) => ({
  eventId,
  status: { $ne: "cancelled" as const },
  checkedInAt: { $ne: null },
});

/** How many attended and have not answered yet: who the email would reach. */
export async function countAwaitingFeedback(eventId: string) {
  await requirePermission("messages", eventId);
  await connectDb();
  return RegistrationModel.countDocuments({
    ...attendedFilter(eventId),
    gaveFeedback: { $ne: true },
    email: { $ne: "" },
  });
}

export async function getFeedbackResults(eventId: string) {
  await requirePermission("viewFeedback", eventId);
  await connectDb();
  const [docs, attended] = await Promise.all([
    FeedbackModel.find({ eventId }).lean(),
    RegistrationModel.countDocuments(attendedFilter(eventId)),
  ]);

  return {
    attended,
    responses: docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name ?? "",
      its: doc.its ?? "",
      answers: doc.answers.map(({ questionId, question, answer }) => ({
        questionId: String(questionId),
        question: String(question),
        values: [answer as string | string[]].flat(),
      })),
    })),
  };
}

export type FeedbackResponse = Awaited<
  ReturnType<typeof getFeedbackResults>
>["responses"][number];

/** Totals for each question: counts for choices and ratings, else the texts. */
export function summarize(
  form: RegistrationForm,
  responses: FeedbackResponse[],
) {
  // The form's questions in order, then any answered before being removed.
  const questions = new Map(
    allQuestions(form).map((q) => [
      q.id,
      { id: q.id, label: q.label, question: q as typeof q | undefined },
    ]),
  );
  for (const { answers } of responses) {
    for (const { questionId: id, question: label } of answers) {
      if (!questions.has(id)) {
        questions.set(id, { id, label, question: undefined });
      }
    }
  }

  return Array.from(questions.values(), ({ id, label, question }) => {
    const answered = responses.flatMap((response) =>
      response.answers
        .filter((a) => a.questionId === id)
        .map((a) => ({ values: a.values, name: response.name })),
    );
    const values = answered.flatMap((a) => a.values);
    const choices =
      question?.type === "rating"
        ? Array.from({ length: question.ratingMax }, (_, i) => String(i + 1))
        : question?.options.length
          ? question.options.map((o) => o.label)
          : null;

    return {
      id,
      label,
      answered: answered.length,
      average:
        question?.type === "rating" && values.length > 0
          ? values.reduce((sum, v) => sum + Number(v), 0) / values.length
          : null,
      // Includes answers that no longer match a current choice.
      counts:
        choices &&
        [...new Set([...choices, ...values])].map((choice) => ({
          choice,
          count: values.filter((v) => v === choice).length,
        })),
      texts: choices
        ? []
        : answered.map((a) => ({ text: a.values.join(", "), name: a.name })),
    };
  });
}
