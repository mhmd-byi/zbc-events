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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  shrinkImage,
  uploadTypes,
} from "@/lib/files";
import {
  allQuestions,
  answerError,
  type Answers,
  fixedFieldError,
  fixedFields,
  type Question,
  type RegistrationForm,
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
  fixed = true,
}: {
  definition: RegistrationForm;
  submitLabel?: string;
  busyLabel?: string;
  /** Ask for name, phone, ITS and email first. Feedback does not. */
  fixed?: boolean;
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
      allQuestions(definition).map((q) => [
        q.id,
        q.type === "checkboxes" ? [] : "",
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
        // The first step always has the fixed fields. A later section with
        // every question hidden by its conditions is skipped.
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
          if (fixed && index === 0) {
            for (const { name } of fixedFields) {
              const error = fixedFieldError(name, values[name]);
              if (error) found[name] = error;
            }
          }
          for (const question of questions) {
            const error = answerError(question, values.answers[question.id]);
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
              {fixed &&
                index === 0 &&
                fixedFields.map(({ name, label, type, autoComplete }) => (
                  <form.Field key={name} name={name}>
                    {(field) => (
                      <Field data-invalid={!!errors[name]}>
                        <FieldLabel htmlFor={`${formId}-${name}`}>
                          {label}
                          <RequiredMark />
                        </FieldLabel>
                        <Input
                          id={`${formId}-${name}`}
                          type={type}
                          autoComplete={autoComplete}
                          value={field.state.value}
                          onChange={(e) => field.handleChange(e.target.value)}
                          aria-invalid={!!errors[name]}
                        />
                        <FieldError>{errors[name]}</FieldError>
                      </Field>
                    )}
                  </form.Field>
                ))}
              {questions.map((question) => (
                <form.Field key={question.id} name={`answers.${question.id}`}>
                  {(field) => (
                    <QuestionField
                      id={`${formId}-${question.id}`}
                      question={question}
                      value={field.state.value}
                      onChange={field.handleChange}
                      onFile={async (file) =>
                        field.handleChange(await pickFile(question.id, file))
                      }
                      error={errors[question.id]}
                    />
                  )}
                </form.Field>
              ))}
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

function QuestionField({
  id,
  question,
  value,
  onChange,
  onFile,
  error,
}: {
  id: string;
  question: Question;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  onFile: (file: File | null) => void;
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

  if (question.type === "checkboxes") {
    return (
      <FieldSet>
        <FieldLegend variant="label">{label}</FieldLegend>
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
        <FieldError>{error}</FieldError>
      </FieldSet>
    );
  }

  if (question.type === "choice" || question.type === "rating") {
    const choices =
      question.type === "choice"
        ? question.options
        : Array.from({ length: question.ratingMax }, (_, i) => ({
            id: String(i + 1),
            label: String(i + 1),
          }));
    return (
      <FieldSet>
        <FieldLegend variant="label">{label}</FieldLegend>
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
        <NativeSelect {...props} className="w-full">
          <NativeSelectOption value="">Choose…</NativeSelectOption>
          {question.options.map((option) => (
            <NativeSelectOption key={option.id} value={option.id}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      ) : (
        <Input
          {...props}
          type={question.type === "short" ? "text" : question.type}
        />
      )}
      <FieldError>{error}</FieldError>
    </Field>
  );
}
