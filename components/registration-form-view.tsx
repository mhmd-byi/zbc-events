import { useForm } from "@tanstack/react-form";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  shrinkImage,
  uploadTypes,
} from "@/lib/files";
import {
  answerError,
  type Answers,
  customQuestions,
  OTHER,
  otherKey,
  type Question,
  type RegistrationForm,
  standardFieldError,
  standardFields,
  trapField,
  visibleQuestionIds,
} from "@/lib/registration-form";

export type RegistrationValues = {
  name: string;
  phone: string;
  its: string;
  email: string;
  answers: Answers;
};

/** The form an attendee fills in, one section per step. */
export function RegistrationFormView({
  definition,
  onSubmit,
  submitLabel = "Register",
  busyLabel = "Registering…",
}: {
  definition: RegistrationForm;
  submitLabel?: string;
  busyLabel?: string;
  /** Gets the answers as JSON in "values", and each file as "file:<id>". */
  onSubmit: (submission: FormData) => void | Promise<void>;
}) {
  const formId = useId();
  const [page, setPage] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [trap, setTrap] = useState("");

  /** Keeps the chosen file and returns its name, which is the answer. */
  async function pickFile(questionId: string, chosen: File | null) {
    const file = chosen && (await shrinkImage(chosen));
    const tooLarge = !!file && file.size > MAX_FILE_BYTES;
    setErrors((current) => ({
      ...current,
      [questionId]: tooLarge ? "Choose a file up to 4 MB" : "",
    }));
    const kept = tooLarge ? null : file;
    setFiles((current) => {
      const next = { ...current };
      if (kept) next[questionId] = kept;
      else delete next[questionId];
      return next;
    });
    return kept?.name ?? "";
  }

  function submit(values: RegistrationValues) {
    const visible = visibleQuestionIds(definition, values.answers);
    const attached = Object.entries(files).filter(([id]) => visible.has(id));
    const total = attached.reduce((sum, [, file]) => sum + file.size, 0);
    if (total > MAX_TOTAL_BYTES) {
      return void toast.error("The files are too large together");
    }
    const data = new FormData();
    data.set("values", JSON.stringify(values));
    data.set(trapField, trap);
    for (const [id, file] of attached) data.set(`file:${id}`, file);
    return onSubmit(data);
  }
  const defaultValues: RegistrationValues = {
    name: "",
    phone: "",
    its: "",
    email: "",
    answers: Object.fromEntries(
      customQuestions(definition).flatMap((q) => [
        [q.id, q.type === "checkboxes" ? [] : ""],
        // What they type when they choose "Other".
        ...(q.other ? [[otherKey(q.id), ""]] : []),
      ]),
    ),
  };
  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => submit(value),
  });

  return (
    <form.Subscribe selector={(state) => state.values}>
      {(values) => {
        const visible = visibleQuestionIds(definition, values.answers);
        // The first step is always shown. A later section with every question
        // hidden by its conditions is skipped.
        const pages = definition.sections.filter(
          (section, i) =>
            i === 0 || section.questions.some((q) => visible.has(q.id)),
        );
        const index = Math.min(page, pages.length - 1);
        const section = pages[index];
        const questions = section.questions.filter((q) => visible.has(q.id));
        const last = index === pages.length - 1;

        function next(event: FormEvent) {
          event.preventDefault();
          const found: Record<string, string> = {};
          for (const question of questions) {
            const error = question.standard
              ? standardFieldError(
                  question.standard,
                  values[question.standard],
                  question.required,
                )
              : answerError(
                  question,
                  values.answers[question.id],
                  String(values.answers[otherKey(question.id)] ?? ""),
                );
            if (error) found[question.id] = error;
          }
          setErrors(found);
          if (Object.keys(found).length > 0) return;
          if (last) form.handleSubmit();
          else setPage(index + 1);
        }

        return (
          <form noValidate onSubmit={next}>
            <input
              name={trapField}
              className="sr-only"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={trap}
              onChange={(e) => setTrap(e.target.value)}
            />
            <FieldGroup>
              {pages.length > 1 && (
                <p className="text-sm text-muted-foreground">
                  Step {index + 1} of {pages.length}
                </p>
              )}
              {section.title && (
                <h2 className="text-lg font-semibold">{section.title}</h2>
              )}
              {questions.map((question) =>
                question.standard ? (
                  <form.Field key={question.id} name={question.standard}>
                    {(field) => (
                      <StandardField
                        id={`${formId}-${question.id}`}
                        question={question}
                        value={field.state.value}
                        onChange={field.handleChange}
                        error={errors[question.id]}
                      />
                    )}
                  </form.Field>
                ) : (
                  <form.Field
                    key={question.id}
                    name={`answers.${question.id}`}
                  >
                    {(field) => (
                      <QuestionField
                        id={`${formId}-${question.id}`}
                        question={question}
                        value={field.state.value}
                        onChange={field.handleChange}
                        onFile={async (file) =>
                          field.handleChange(
                            await pickFile(question.id, file),
                          )
                        }
                        other={String(
                          values.answers[otherKey(question.id)] ?? "",
                        )}
                        onOther={(text) =>
                          form.setFieldValue(
                            `answers.${otherKey(question.id)}`,
                            text,
                          )
                        }
                        error={errors[question.id]}
                      />
                    )}
                  </form.Field>
                ),
              )}
              <div className="flex gap-2">
                {index > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setPage(index - 1)}
                  >
                    Back
                  </Button>
                )}
                <form.Subscribe selector={(state) => state.isSubmitting}>
                  {(isSubmitting) => (
                    <Button type="submit" size="lg" disabled={isSubmitting}>
                      {isSubmitting
                        ? busyLabel
                        : last
                          ? submitLabel
                          : "Next"}
                    </Button>
                  )}
                </form.Subscribe>
              </div>
            </FieldGroup>
          </form>
        );
      }}
    </form.Subscribe>
  );
}

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  );
}

/** Name, phone, ITS number or email: kept with the registration itself. */
function StandardField({
  id,
  question,
  value,
  onChange,
  error,
}: {
  id: string;
  question: Question;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
}) {
  const kind =
    standardFields.find((field) => field.name === question.standard) ??
    standardFields[0];
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>
        {question.label || kind.label}
        {question.required && <RequiredMark />}
      </FieldLabel>
      <Input
        id={id}
        type={kind.type}
        autoComplete={kind.autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
      />
      {question.help && <FieldDescription>{question.help}</FieldDescription>}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

function QuestionField({
  id,
  question,
  value,
  onChange,
  onFile,
  other,
  onOther,
  error,
}: {
  id: string;
  question: Question;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  onFile: (file: File | null) => void;
  /** What they typed for "Other". */
  other: string;
  onOther: (text: string) => void;
  error: string | undefined;
}) {
  const text = typeof value === "string" ? value : "";
  const selected = Array.isArray(value) ? value : [];
  const label = (
    <>
      {question.label || "Untitled question"}
      {question.required && <RequiredMark />}
    </>
  );
  const help = question.help && (
    <FieldDescription>{question.help}</FieldDescription>
  );
  // Shown once "Other" is chosen, for their own answer.
  const otherInput = (
    <Input
      aria-label={`${question.label || "Your answer"}: Other`}
      placeholder="Type your answer"
      maxLength={500}
      value={other}
      onChange={(e) => onOther(e.target.value)}
      aria-invalid={!!error}
    />
  );

  if (question.type === "checkboxes") {
    return (
      <FieldSet>
        <FieldLegend variant="label">{label}</FieldLegend>
        {help}
        {question.options.map((option) => (
          <Field key={option.id} orientation="horizontal">
            <Checkbox
              id={`${id}-${option.id}`}
              checked={selected.includes(option.id)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selected, option.id]
                    : selected.filter((item) => item !== option.id),
                )
              }
            />
            <FieldLabel htmlFor={`${id}-${option.id}`}>
              {option.label}
            </FieldLabel>
          </Field>
        ))}
        {question.other && (
          <Field orientation="horizontal">
            <Checkbox
              id={`${id}-${OTHER}`}
              checked={selected.includes(OTHER)}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selected, OTHER]
                    : selected.filter((item) => item !== OTHER),
                )
              }
            />
            <FieldLabel htmlFor={`${id}-${OTHER}`}>Other</FieldLabel>
          </Field>
        )}
        {selected.includes(OTHER) && otherInput}
        <FieldError>{error}</FieldError>
      </FieldSet>
    );
  }

  if (question.type === "choice" || question.type === "rating") {
    const choices =
      question.type === "choice"
        ? [
            ...question.options,
            ...(question.other ? [{ id: OTHER, label: "Other" }] : []),
          ]
        : Array.from({ length: question.ratingMax }, (_, i) => ({
            id: String(i + 1),
            label: String(i + 1),
          }));
    return (
      <FieldSet>
        <FieldLegend variant="label">{label}</FieldLegend>
        {help}
        <RadioGroup
          value={text}
          onValueChange={(next) => onChange(String(next))}
          className={
            question.type === "rating" ? "flex flex-wrap gap-4" : undefined
          }
        >
          {choices.map((choice) => (
            <Field
              key={choice.id}
              orientation="horizontal"
              className={question.type === "rating" ? "w-auto" : undefined}
            >
              <RadioGroupItem id={`${id}-${choice.id}`} value={choice.id} />
              <FieldLabel htmlFor={`${id}-${choice.id}`}>
                {choice.label}
              </FieldLabel>
            </Field>
          ))}
        </RadioGroup>
        {question.type === "choice" && text === OTHER && otherInput}
        <FieldError>{error}</FieldError>
      </FieldSet>
    );
  }

  if (question.type === "file") {
    return (
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          type="file"
          accept={uploadTypes.join(",")}
          aria-invalid={!!error}
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
        {/* The picker empties when you go back a step; the file is kept. */}
        <FieldDescription>
          {text ? `Selected: ${text}` : "PDF or photo, up to 4 MB"}
        </FieldDescription>
        {help}
        <FieldError>{error}</FieldError>
      </Field>
    );
  }

  const props = {
    id,
    value: text,
    "aria-invalid": !!error,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {question.type === "paragraph" ? (
        <Textarea {...props} rows={4} />
      ) : question.type === "dropdown" ? (
        <Select
          id={id}
          className="w-full"
          value={text}
          options={[
            ...question.options.map((option) => ({
              value: option.id,
              label: option.label,
            })),
            ...(question.other ? [{ value: OTHER, label: "Other" }] : []),
          ]}
          onValueChange={onChange}
          aria-invalid={!!error}
        />
      ) : (
        <Input
          {...props}
          type={question.type === "short" ? "text" : question.type}
        />
      )}
      {question.type === "dropdown" && text === OTHER && otherInput}
      {help}
      <FieldError>{error}</FieldError>
    </Field>
  );
}
