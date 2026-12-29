"use client";

import { useForm } from "@tanstack/react-form";
import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RegistrationFormView } from "@/components/registration-form-view";
import { DragHandle, SortableList } from "@/components/sortable-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  cleanForm,
  conditionSources,
  describeFormIssue,
  newId,
  type Question,
  questionTypes,
  type RegistrationForm,
  registrationFormSchema,
  type Section,
} from "@/lib/registration-form";
import { saveDefaultForm } from "../../../default-form/actions";
import { saveRegistrationForm } from "../../actions";
import { saveFeedbackForm } from "../feedback/actions";
import { QuestionEditor } from "./question-editor";

function newQuestion(): Question {
  return {
    id: newId(),
    type: "short",
    label: "",
    required: false,
    options: [],
    ratingMax: 5,
    showIf: null,
  };
}

function swap<T>(list: T[], a: number, b: number) {
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function FormBuilder({
  eventId,
  defaultValues,
  kind = "registration",
}: {
  /** null: the default form that new events start with. */
  eventId: string | null;
  defaultValues: RegistrationForm;
  kind?: "registration" | "feedback";
}) {
  const feedback = kind === "feedback";
  // Feedback is anonymous by default, so it takes no files.
  const types = feedback
    ? questionTypes.filter((type) => type !== "file")
    : questionTypes;
  const [preview, setPreview] = useState(false);
  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      const parsed = registrationFormSchema.safeParse(cleanForm(value));
      if (!parsed.success) {
        return void toast.error(describeFormIssue(parsed.error.issues[0]));
      }
      const result =
        eventId === null
          ? await saveDefaultForm(parsed.data)
          : await (feedback ? saveFeedbackForm : saveRegistrationForm)(
              eventId,
              parsed.data,
            );
      if (result.error) return void toast.error(result.error);
      toast.success("Form saved");
    },
  });

  return (
    <>
      {/* Floats under the tab bar while the form scrolls. */}
      <div className="glass sticky top-[4.75rem] z-20 flex justify-between gap-2 rounded-full p-1.5">
        <Button
          type="button"
          variant="outline"
          onClick={() => setPreview(!preview)}
        >
          {preview ? "Back to editing" : "Preview"}
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => form.handleSubmit()}
            >
              {isSubmitting ? "Saving…" : "Save form"}
            </Button>
          )}
        </form.Subscribe>
      </div>

      <form.Subscribe selector={(state) => state.values}>
        {(values) => {
          if (preview) {
            return (
              <Card>
                <CardContent>
                  <RegistrationFormView
                    submitLabel={feedback ? "Send feedback" : "Register"}
                    definition={cleanForm(values)}
                    onSubmit={() => {
                      toast.success("Preview only. Nothing was saved.");
                    }}
                  />
                </CardContent>
              </Card>
            );
          }

          const { sections } = values;
          const setSections = (next: Section[]) =>
            form.setFieldValue("sections", next);
          const setSection = (section: Section) =>
            setSections(
              sections.map((s) => (s.id === section.id ? section : s)),
            );

          return (
            <>
              {sections.map((section, s) => {
                const setQuestions = (questions: Question[]) =>
                  setSection({ ...section, questions });
                const { questions } = section;

                return (
                  <section
                    key={section.id}
                    className="flex flex-col gap-3 rounded-[2rem] bg-foreground/[0.035] p-3 ring-1 ring-foreground/[0.06]"
                  >
                    <div className="flex gap-1">
                      <Input
                        aria-label={`Section ${s + 1} title`}
                        placeholder={`Section ${s + 1} title (optional)`}
                        value={section.title}
                        onChange={(e) =>
                          setSection({ ...section, title: e.target.value })
                        }
                      />
                      {sections.length > 1 && (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Move section up"
                            disabled={s === 0}
                            onClick={() =>
                              setSections(swap(sections, s, s - 1))
                            }
                          >
                            <ArrowUpIcon />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Move section down"
                            disabled={s === sections.length - 1}
                            onClick={() =>
                              setSections(swap(sections, s, s + 1))
                            }
                          >
                            <ArrowDownIcon />
                          </Button>
                          {/* The standard fields cannot be deleted. */}
                          {!questions.some((q) => q.standard) && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Delete section"
                              onClick={() => {
                                if (
                                  questions.length > 0 &&
                                  !window.confirm(
                                    "Delete this section and its questions?",
                                  )
                                ) {
                                  return;
                                }
                                setSections(
                                  sections.filter((x) => x.id !== section.id),
                                );
                              }}
                            >
                              <Trash2Icon />
                            </Button>
                          )}
                        </>
                      )}
                    </div>

                    <SortableList
                      items={questions}
                      onReorder={setQuestions}
                      noun="question"
                      nameOf={(question, position) =>
                        question.label || `Question ${position}`
                      }
                      className="flex flex-col gap-3"
                      renderItem={(question, q, handle) => (
                        <QuestionEditor
                          dragHandle={
                            <DragHandle
                              handle={handle}
                              label={`Move question ${q + 1}`}
                            />
                          }
                          types={types}
                          question={question}
                          sources={conditionSources(values, question.id)}
                          onChange={(next) =>
                            setQuestions(
                              questions.map((x) =>
                                x.id === next.id ? next : x,
                              ),
                            )
                          }
                          onMoveUp={
                            q > 0
                              ? () => setQuestions(swap(questions, q, q - 1))
                              : undefined
                          }
                          onMoveDown={
                            q < questions.length - 1
                              ? () => setQuestions(swap(questions, q, q + 1))
                              : undefined
                          }
                          onRemove={
                            question.standard
                              ? undefined
                              : () =>
                                  setQuestions(
                                    questions.filter(
                                      (x) => x.id !== question.id,
                                    ),
                                  )
                          }
                        />
                      )}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      className="self-start"
                      onClick={() =>
                        setQuestions([...questions, newQuestion()])
                      }
                    >
                      Add question
                    </Button>
                  </section>
                );
              })}

              <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() =>
                  setSections([
                    ...sections,
                    { id: newId(), title: "", questions: [] },
                  ])
                }
              >
                Add section
              </Button>
            </>
          );
        }}
      </form.Subscribe>
    </>
  );
}
