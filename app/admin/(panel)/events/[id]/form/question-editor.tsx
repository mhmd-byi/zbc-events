import {
  ArrowDownAZIcon,
  ArrowDownIcon,
  ArrowDownZAIcon,
  ArrowUpIcon,
  Trash2Icon,
} from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  hasOptions,
  newId,
  type Question,
  questionTypeLabels,
  type QuestionType,
} from "@/lib/registration-form";
import { OptionList } from "./option-list";

export function QuestionEditor({
  types,
  question,
  sources,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
  dragHandle,
}: {
  /** The kinds of question this form allows. */
  types: QuestionType[];
  question: Question;
  /** Earlier questions this one can be made conditional on. */
  sources: Question[];
  onChange: (question: Question) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** Left out for the standard fields, which cannot be deleted. */
  onRemove?: () => void;
  /** The grip for dragging the question to another position. */
  dragHandle?: ReactNode;
}) {
  const id = useId();
  const set = (changes: Partial<Question>) =>
    onChange({ ...question, ...changes });
  const setOptions = (options: Question["options"]) => set({ options });
  /** Puts the options in alphabetical order, or the reverse. */
  const sortOptions = (direction: 1 | -1) =>
    setOptions(
      [...question.options].sort(
        (a, b) =>
          direction *
          a.label.localeCompare(b.label, "en-IN", {
            numeric: true,
            sensitivity: "base",
          }),
      ),
    );
  // Name, phone, ITS number and email: kept with the registration itself, so
  // their kind and conditions are fixed. Only the ITS number must stay as is.
  const standard = !!question.standard;
  const itsNumber = question.standard === "its";
  const condition = question.showIf
    ? `${question.showIf.questionId}:${question.showIf.optionId}`
    : "";

  return (
    <Card className={question.off ? "opacity-60" : undefined}>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {dragHandle}
            <Input
              aria-label="Question"
              placeholder="Question"
              value={question.label}
              onChange={(e) => set({ label: e.target.value })}
            />
          </div>
          {standard ? (
            <p className="self-center text-sm text-muted-foreground">
              Standard field
            </p>
          ) : (
            <Select
              aria-label="Question type"
              value={question.type}
              options={types.map((type) => ({
                value: type,
                label: questionTypeLabels[type],
              }))}
              onValueChange={(next) => {
                const type = next as QuestionType;
                const needsOption =
                  hasOptions(type) && question.options.length === 0;
                set({
                  type,
                  options: needsOption
                    ? [{ id: newId(), label: "" }]
                    : question.options,
                });
              }}
            />
          )}
        </div>

        <Input
          aria-label="Help text"
          placeholder="Help text under the question (optional)"
          value={question.help ?? ""}
          onChange={(e) => set({ help: e.target.value })}
        />

        {itsNumber && (
          <p className="text-sm text-muted-foreground">
            The ITS number is always asked, always required, and must be 8
            digits. It stops one person registering twice.
          </p>
        )}

        {hasOptions(question.type) && (
          <div className="flex flex-col gap-2">
            <OptionList options={question.options} onChange={setOptions} />
            {question.other && (
              <p className="pl-10 text-sm text-muted-foreground">
                Other (people type their own answer)
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Button
                type="button"
                variant="link"
                className="px-0"
                onClick={() =>
                  setOptions([...question.options, { id: newId(), label: "" }])
                }
              >
                Add option
              </Button>
              {question.options.length > 1 && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => sortOptions(1)}
                  >
                    <ArrowDownAZIcon aria-hidden="true" />
                    Sort A to Z
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => sortOptions(-1)}
                  >
                    <ArrowDownZAIcon aria-hidden="true" />
                    Sort Z to A
                  </Button>
                </>
              )}
            </div>
            <Field orientation="horizontal">
              <Checkbox
                id={`${id}-other`}
                checked={!!question.other}
                onCheckedChange={(other) => set({ other })}
              />
              <FieldLabel htmlFor={`${id}-other`}>
                Add “Other”, where people type their own answer
              </FieldLabel>
            </Field>
          </div>
        )}

        {question.type === "file" && (
          <p className="text-sm text-muted-foreground">
            They attach a PDF or photo, up to 4 MB.
          </p>
        )}

        {question.type === "rating" && (
          <Field orientation="horizontal">
            <FieldLabel htmlFor={`${id}-max`}>Highest rating</FieldLabel>
            <Select
              id={`${id}-max`}
              className="min-w-24"
              value={String(question.ratingMax)}
              options={[3, 4, 5, 6, 7, 8, 9, 10].map((max) => ({
                value: String(max),
                label: String(max),
              }))}
              onValueChange={(max) => set({ ratingMax: Number(max) })}
            />
          </Field>
        )}

        {!standard && sources.length > 0 && (
          <Select
            aria-label="When to show this question"
            className="w-full"
            value={condition}
            options={[
              { value: "", label: "Always show" },
              ...sources.flatMap((source) =>
                source.options.map((option) => ({
                  value: `${source.id}:${option.id}`,
                  label: `Show only if “${source.label || "Untitled"}” is “${option.label || "Untitled"}”`,
                })),
              ),
            ]}
            onValueChange={(next) => {
              const [questionId, optionId] = next.split(":");
              set({ showIf: optionId ? { questionId, optionId } : null });
            }}
          />
        )}

        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Field orientation="horizontal" className="w-auto">
              <Checkbox
                id={`${id}-required`}
                checked={question.required}
                disabled={itsNumber || question.off}
                onCheckedChange={(required) => set({ required })}
              />
              <FieldLabel htmlFor={`${id}-required`}>Required</FieldLabel>
            </Field>
            {standard && !itsNumber && (
              <Field orientation="horizontal" className="w-auto">
                <Checkbox
                  id={`${id}-ask`}
                  checked={!question.off}
                  onCheckedChange={(ask) => set({ off: !ask })}
                />
                <FieldLabel htmlFor={`${id}-ask`}>Ask this</FieldLabel>
              </Field>
            )}
          </div>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Move question up"
              disabled={!onMoveUp}
              onClick={onMoveUp}
            >
              <ArrowUpIcon />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Move question down"
              disabled={!onMoveDown}
              onClick={onMoveDown}
            >
              <ArrowDownIcon />
            </Button>
            {onRemove && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Delete question"
                onClick={onRemove}
              >
                <Trash2Icon />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
