// Shared by the user forms and the server actions.
import { z } from "zod";
import { permissionIds } from "@/lib/permissions";

export const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(200);

export const userInputSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  // Blank keeps the current password of an existing user.
  password: z.union([z.literal(""), newPassword]),
  permissions: z.array(z.enum(permissionIds)),
  allEvents: z.boolean(),
  eventIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(1000),
});

export type UserInput = z.input<typeof userInputSchema>;

export const passwordChangeSchema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(200),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    message: "The passwords do not match",
    path: ["confirm"],
  });
