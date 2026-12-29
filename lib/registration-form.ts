// Shared by the form builder, the form itself and the server, so all three
// agree on what a valid form and a valid answer are.
import { z } from "zod";

export const questionTypeLabels = {
  short: "Short answer",
  paragraph: "Paragraph",
  choice: "Multiple choice",
  checkboxes: "Checkboxes",
  dropdown: "Dropdown",
  date: "Date",
  number: "Number",
  rating: "Rating scale",
  file: "File upload",
} as const;

export type QuestionType = keyof typeof questionTypeLabels;
export const questionTypes = Object.keys(questionTypeLabels) as QuestionType[];

export function hasOptions(type: QuestionType) {
  return type === "choice" || type === "checkboxes" || type === "dropdown";
}

// Asked at the start of every registration form. Their answers are kept with
// the registration itself, under these names, rather than with the other answers.
export const standardFields = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel" },
  { name: "its", label: "ITS number", type: "text", autoComplete: "off" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
] as const;

export type StandardFieldName = (typeof standardFields)[number]["name"];

const standardNames = standardFields.map((field) => field.name) as [
  StandardFieldName,
  ...StandardFieldName[],
];

// Starts with a letter: form libraries read an all-digit key as an array index.
const idSchema = z.string().regex(/^[a-z][a-z0-9]*$/);

const optionSchema = z.object({
  id: idSchema,
  label: z.string().trim().min(1, "Fill in or remove the empty option").max(200),
});

const questionSchema = z
  .object({
    id: idSchema,
    type: z.enum(questionTypes),
    label: z.string().trim().min(1, "Enter the question").max(300),
    /** A line of help shown under the question. */
    help: z.string().trim().max(300).optional(),
    required: z.boolean(),
    /** Set on the standard fields, which are told apart by it. */
    standard: z.enum(standardNames).optional(),
    /** Standard fields only: not asked at all. */
    off: z.boolean().optional(),
    // Long lists, such as business sub-categories, need room.
    options: z.array(optionSchema).max(500),
    ratingMax: z.number().int().min(3).max(10),
    /** Show only when an earlier question has this option selected. */
    showIf: z.object({ questionId: idSchema, optionId: idSchema }).nullable(),
    /** Questions with options only: an "Other" choice where people type. */
    other: z.boolean().optional(),
  })
  .refine((q) => !hasOptions(q.type) || q.options.length > 0, {
    message: "Add at least one option",
    path: ["options"],
  });

const sectionSchema = z.object({
  id: idSchema,
  title: z.string().trim().max(200),
  questions: z.array(questionSchema).max(100),
});

export const registrationFormSchema = z.object({
  sections: z.array(sectionSchema).min(1).max(20),
});

export type RegistrationForm = z.infer<typeof registrationFormSchema>;
export type Section = RegistrationForm["sections"][number];
export type Question = Section["questions"][number];
export type Answers = Record<string, string | string[]>;

/** The value of the "Other" choice. Option ids are made by newId, never this. */
export const OTHER = "other";

/** Where the words typed for "Other" are kept among the answers. */
export const otherKey = (questionId: string) => `${questionId}_other`;

/** A short random id. Call from event handlers, not during rendering. */
export function newId() {
  return `i${Math.random().toString(36).slice(2, 10)}`;
}

/** What a feedback form asks until the organizer changes it. */
export function defaultFeedbackForm(): RegistrationForm {
  const question = { options: [], ratingMax: 5, showIf: null };
  return {
    sections: [
      {
        id: "s1",
        title: "",
        questions: [
          {
            ...question,
            id: "rating",
            type: "rating",
            label: "How would you rate the event overall?",
            required: true,
          },
          {
            ...question,
            id: "comments",
            type: "paragraph",
            label: "Comments or suggestions",
            required: false,
          },
        ],
      },
    ],
  };
}

export function emptyForm(): RegistrationForm {
  return { sections: [{ id: "s1", title: "", questions: [] }] };
}

export function allQuestions(form: RegistrationForm) {
  return form.sections.flatMap((section) => section.questions);
}

/** The questions the organizer added, without the standard fields. */
export function customQuestions(form: RegistrationForm) {
  return allQuestions(form).filter((question) => !question.standard);
}

/** Whether the standard field is on this form and not turned off. */
export function isAsked(form: RegistrationForm, name: StandardFieldName) {
  return allQuestions(form).some((q) => q.standard === name && !q.off);
}

function standardQuestion({
  name,
  label,
}: (typeof standardFields)[number]): Question {
  return {
    id: name,
    type: "short",
    label,
    help: "",
    required: true,
    options: [],
    ratingMax: 5,
    showIf: null,
    standard: name,
    off: false,
  };
}

/**
 * Makes sure the form has each standard field once, with the rules that cannot
 * be changed. Missing ones are added at the start: forms saved before they could
 * be changed have none, and every one of them asked for all four.
 */
export function withStandardFields(form: RegistrationForm): RegistrationForm {
  const seen = new Set<StandardFieldName>();
  const sections = form.sections.map((section) => ({
    ...section,
    questions: section.questions.flatMap((question): Question[] => {
      const name = question.standard;
      if (!name) return [question];
      if (seen.has(name)) return [];
      seen.add(name);
      // The ITS number tells people apart, so it is always asked and required.
      const its = name === "its";
      return [
        {
          ...question,
          id: name,
          type: "short",
          options: [],
          showIf: null,
          required: its || question.required,
          off: !its && !!question.off,
        },
      ];
    }),
  }));
  const missing = standardFields
    .filter((field) => !seen.has(field.name))
    .map(standardQuestion);
  sections[0] = {
    ...sections[0],
    questions: [...missing, ...sections[0].questions],
  };
  return { sections };
}

/** A form as stored, ready to use. null when none has been saved yet. */
export function readForm(stored: unknown): RegistrationForm {
  return withStandardFields((stored as RegistrationForm | null) ?? emptyForm());
}

/** Earlier questions with options, which a condition may depend on. */
export function conditionSources(form: RegistrationForm, questionId: string) {
  const questions = allQuestions(form);
  const index = questions.findIndex((q) => q.id === questionId);
  return questions.slice(0, index).filter((q) => hasOptions(q.type));
}

/** Drops leftover options and conditions that no longer point at an earlier option. */
export function cleanForm(form: RegistrationForm): RegistrationForm {
  return {
    sections: form.sections.map((section) => ({
      ...section,
      questions: section.questions.map(({ other, ...question }) => {
        const conditionHolds = conditionSources(form, question.id).some(
          (source) =>
            source.id === question.showIf?.questionId &&
            source.options.some((o) => o.id === question.showIf?.optionId),
        );
        const options = hasOptions(question.type);
        return {
          ...question,
          options: options ? question.options : [],
          showIf: conditionHolds ? question.showIf : null,
          // Kept only where it applies, so it is never saved as empty.
          ...(options && other ? { other: true } : {}),
        };
      }),
    })),
  };
}

/** Ids of the questions to show for these answers. */
export function visibleQuestionIds(form: RegistrationForm, answers: Answers) {
  const visible = new Set<string>();
  // Conditions only point backwards, so one pass in form order is enough.
  for (const { id, showIf, off } of allQuestions(form)) {
    if (off) continue;
    const met =
      !showIf ||
      (visible.has(showIf.questionId) &&
        [answers[showIf.questionId]].flat().includes(showIf.optionId));
    if (met) visible.add(id);
  }
  return visible;
}

/**
 * The problem with an answer, or "" when it is fine. other is what was typed
 * for the "Other" choice.
 */
export function answerError(
  question: Question,
  answer: string | string[] = "",
  other = "",
) {
  const empty =
    typeof answer === "string" ? !answer.trim() : answer.length === 0;
  if (empty) return question.required ? "This question is required" : "";

  // The server receives whatever the request holds, so check the shape too.
  const values = [answer].flat();
  if (Array.isArray(answer) !== (question.type === "checkboxes")) {
    return "Check this answer";
  }
  const otherChosen = !!question.other && values.includes(OTHER);
  if (
    hasOptions(question.type) &&
    !values.every(
      (value) =>
        question.options.some((o) => o.id === value) ||
        (value === OTHER && question.other),
    )
  ) {
    return "Choose from the listed options";
  }
  if (otherChosen && !other.trim()) return "Type your answer for Other";
  if (otherChosen && other.trim().length > 500) {
    return "Keep the Other answer under 500 characters";
  }
  if (question.type === "number" && !Number.isFinite(Number(answer))) {
    return "Enter a number";
  }
  if (question.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(values[0])) {
    return "Enter a date";
  }
  const rating = Number(answer);
  if (
    question.type === "rating" &&
    !(Number.isInteger(rating) && rating >= 1 && rating <= question.ratingMax)
  ) {
    return "Choose a rating";
  }
  return "";
}

/** An answer in words: option names, and what was typed for "Other". */
export function answerText(
  question: Question,
  answer: string | string[],
  other: string,
) {
  const text = (value: string) =>
    value === OTHER && question.other
      ? other.trim()
      : (question.options.find((o) => o.id === value)?.label ?? value.trim());
  return Array.isArray(answer) ? answer.map(text) : text(answer);
}

// A form field people never see. Only a script that fills everything in sends
// it, which is how the public registration form spots one.
export const trapField = "contact_me_by_fax";

export const registrationStatuses = [
  "confirmed",
  "pending",
  "waitlist",
  "cancelled",
] as const;

export type RegistrationStatus = (typeof registrationStatuses)[number];

/** The problem with a standard field's value, or "" when it is fine. */
export function standardFieldError(
  name: StandardFieldName,
  value: string,
  required = true,
) {
  const text = value.trim();
  if (!text) return required ? "This is required" : "";
  if (name === "phone" && !/^\+?[\d\s-]{10,15}$/.test(text)) {
    return "Enter a valid phone number";
  }
  if (name === "its" && !/^\d{8}$/.test(text)) {
    return "ITS number must be 8 digits";
  }
  if (name === "email" && !z.email().safeParse(text).success) {
    return "Enter a valid email";
  }
  return "";
}

/** Turns a validation issue into "Section 1, question 2: Enter the question". */
export function describeFormIssue({
  path,
  message,
}: {
  path: PropertyKey[];
  message: string;
}) {
  const [, section, , question] = path;
  if (typeof section !== "number") return message;
  const where =
    typeof question === "number" ? `, question ${question + 1}` : "";
  return `Section ${section + 1}${where}: ${message}`;
}
