// Shared by the browser form and the server action, so both apply the same rules.
import { z } from "zod";

export const eventStatuses = ["draft", "published", "cancelled"] as const;
export type EventStatus = (typeof eventStatuses)[number];

// Like name@bank. Also what the UPI ID is checked against when read from a QR.
export const upiIdPattern = /^[\w.-]{2,}@[a-zA-Z][\w.-]+$/;

// The value format of <input type="datetime-local">.
const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const eventInputSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(200),
    description: z.string().trim().max(5000),
    // HTML from the About editor. The server cleans it before saving.
    about: z.string().max(200_000, "The About text is too long"),
    venue: z.string().trim().min(1, "Venue is required").max(300),
    startsAt: z.string().regex(localDateTime, "Start date and time are required"),
    endsAt: z.union([z.literal(""), z.string().regex(localDateTime)]),
    // Blank means no limit.
    capacity: z
      .string()
      .regex(/^([1-9]\d{0,5})?$/, "Enter a whole number above 0, or leave blank"),
    // Blank means registration closes when the event starts.
    closesAt: z.union([z.literal(""), z.string().regex(localDateTime)]),
    requiresApproval: z.boolean(),
    // Whole rupees. Blank means free.
    fee: z
      .string()
      .regex(/^([1-9]\d{0,6})?$/, "Enter the fee in rupees, or leave blank"),
    upiId: z.union([
      z.literal(""),
      z.string().regex(upiIdPattern, "Enter a UPI ID like name@bank"),
    ]),
  })
  .refine((event) => !event.fee || event.upiId, {
    message: "Enter the UPI ID that receives the fee",
    path: ["upiId"],
  })
  .refine((event) => !event.endsAt || event.endsAt > event.startsAt, {
    message: "End must be after the start",
    path: ["endsAt"],
  });

export type EventInput = z.infer<typeof eventInputSchema>;
