"use server";

import { revalidatePath } from "next/cache";
import { savePaymentRef } from "@/lib/tickets";

/** No sign-in: holding the ticket code is what allows this. */
export async function submitPaymentRef(code: string, ref: unknown) {
  const result = await savePaymentRef(code, ref);
  if (!result.error) revalidatePath(`/tickets/${code}`);
  return result;
}
