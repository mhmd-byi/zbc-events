import { ArrowDownIcon, ArrowUpIcon, Trash2Icon, XIcon } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  hasOptions,
  newId,
  type Question,
  questionTypeLabels,
  type QuestionType,
} from "@/lib/registration-form";

export function QuestionEditor({
  types,
  question,
  sources,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  /** The kinds of question this form allows. */
  types: QuestionType[];
  question: Question;
  /** Earlier questions this one can be made conditional on. */
  sources: Question[];
  onChange: (question: Question) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove: () => void;
}) {
  const id = useId();
  const set = (changes: Partial<Question>) =>
    onChange({ ...question, ...changes });
  const setOptions = (options: Question["options"]) => set({ options });
  const condition = question.showIf
    ? `${question.showIf.questionId}:${question.showIf.optionId}`
    : "";

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            aria-label="Question"
            placeholder="Question"
            value={question.label}
            onChange={(e) => set({ label: e.target.value })}
          />
          <NativeSelect
            aria-label="Question type"
            value={question.type}
            onChange={(e) => {
              const type = e.target.value as QuestionType;
              const needsOption =
                hasOptions(type) && question.options.length === 0;
              set({
                type,
                options: needsOption
                  ? [{ id: newId(), label: "" }]
                  : question.options,
              });
            }}
          >
            {types.map((type) => (
              <NativeSelectOption key={type} value={type}>
                {questionTypeLabels[type]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        {hasOptions(question.type) && (
          <div className="flex flex-col gap-2">
            {question.options.map((option, i) => (
              <div key={option.id} className="flex gap-2">
                <Input
                  aria-label={`Option ${i + 1}`}
                  placeholder={`Option ${i + 1}`}
                  value={option.label}
                  onChange={(e) =>
                    setOptions(
                      question.options.map((o) =>
                        o.id === option.id
                          ? { ...o, label: e.target.value }
                          : o,
                      ),
                    )
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove option ${i + 1}`}
                  onClick={() =>
                    setOptions(
                      question.options.filter((o) => o.id !== option.id),
                    )
                  }
                >
                  <XIcon />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="link"
              className="self-start px-0"
              onClick={() =>
                setOptions([...question.options, { id: newId(), label: "" }])
              }
            >
              Add option
            </Button>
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
            <NativeSelect
              id={`${id}-max`}
              value={question.ratingMax}
              onChange={(e) => set({ ratingMax: Number(e.target.value) })}
            >
              {[3, 4, 5, 6, 7, 8, 9, 10].map((max) => (
                <NativeSelectOption key={max} value={max}>
                  {max}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}

        {sources.length > 0 && (
          <NativeSelect
            aria-label="When to show this question"
            className="w-full"
            value={condition}
            onChange={(e) => {
              const [questionId, optionId] = e.target.value.split(":");
              set({ showIf: optionId ? { questionId, optionId } : null });
            }}
          >
            <NativeSelectOption value="">Always show</NativeSelectOption>
            {sources.flatMap((source) =>
              source.options.map((option) => (
                <NativeSelectOption
                  key={`${source.id}:${option.id}`}
                  value={`${source.id}:${option.id}`}
                >
                  Show only if “{source.label || "Untitled"}” is “
                  {option.label || "Untitled"}”
                </NativeSelectOption>
              )),
            )}
          </NativeSelect>
        )}

        <div className="flex items-center justify-between">
          <Field orientation="horizontal" className="w-auto">
            <Checkbox
              id={`${id}-required`}
              checked={question.required}
              onCheckedChange={(required) => set({ required })}
            />
            <FieldLabel htmlFor={`${id}-required`}>Required</FieldLabel>
          </Field>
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Delete question"
              onClick={onRemove}
            >
              <Trash2Icon />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
