"use server";

import { registerForEvent } from "@/lib/registrations";

/** No sign-in: registerForEvent validates everything it is given. */
export async function register(eventId: string, input: unknown) {
  return registerForEvent(eventId, input);
}
