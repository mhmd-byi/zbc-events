"use server";

import { revalidatePath } from "next/cache";
import { submitFeedback } from "@/lib/feedback";
import { savePaymentRef } from "@/lib/tickets";

/** No sign-in: holding the ticket code is what allows this. */
export async function submitPaymentRef(code: string, ref: unknown) {
  const result = await savePaymentRef(code, ref);
  if (!result.error) revalidatePath(`/tickets/${code}`);
  return result;
}

/** No sign-in either: submitFeedback checks the ticket holder attended. */
export async function sendFeedback(code: string, data: unknown) {
  const result = await submitFeedback(code, data);
  if (!result.error) {
    revalidatePath(`/tickets/${code}`);
    revalidatePath(`/tickets/${code}/feedback`);
  }
  return result;
}
