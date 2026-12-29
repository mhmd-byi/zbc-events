import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import {
  countAwaitingFeedback,
  getFeedbackResults,
  summarize,
} from "@/lib/feedback";
import { can } from "@/lib/permissions";
import { ExportButton } from "./export-button";
import { FeedbackSettings } from "./settings";
import { ChecksSkeleton, LinesSkeleton, Loading, TitleSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function FeedbackResultsPage({
  params,
}: PageProps<"/admin/events/[id]/feedback">) {
  return (
    <Suspense fallback={
        <Loading label="Loading feedback">
          <TitleSkeleton back subtitle />
          <ChecksSkeleton rows={2} />
          <Skeleton className="h-10 w-64 max-w-full" />
          {[0, 1].map((i) => (
            <div key={i} className="glass flex flex-col gap-4 rounded-[1.75rem] p-5">
              <Skeleton className="h-5 w-1/2" />
              <LinesSkeleton lines={3} />
            </div>
          ))}
        </Loading>
      }>
      {params.then(({ id }) => (
        <Results id={id} />
      ))}
    </Suspense>
  );
}

async function Results({ id }: { id: string }) {
  const event = await getEvent(id);
  if (!event) notFound();

  const user = await requireUser();
  const canView = can(user, "viewFeedback", event.id);
  const canEdit = can(user, "editEvents", event.id);
  const canEmail = can(user, "messages", event.id);
  if (!canView && !canEdit && !canEmail) notFound();

  const { responses, attended } = canView
    ? await getFeedbackResults(event.id)
    : { responses: [], attended: 0 };
  const waiting = canEmail ? await countAwaitingFeedback(event.id) : null;
  const questions = summarize(event.feedbackForm, responses);
  const named = responses.some((response) => response.name);

  return (
    <>
      <div className="flex flex-col gap-1">
        <BackLink href={`/admin/events/${event.id}`}>{event.title}</BackLink>
        <h1 className="text-large-title">Feedback</h1>
        {canView && (
          <p className="text-muted-foreground">
            {responses.length} answered · {attended} attended
          </p>
        )}
      </div>

      <FeedbackSettings
        eventId={event.id}
        open={event.feedbackOpen}
        names={event.feedbackNames}
        canEdit={canEdit}
        waiting={waiting}
      />

      <div className="flex flex-wrap gap-2">
        {canEdit && (
          <Link
            href={`/admin/events/${event.id}/feedback/form`}
            className={buttonVariants({ variant: "outline" })}
          >
            Edit questions
          </Link>
        )}
        {responses.length > 0 && (
          <ExportButton
            fileName={`${event.title} feedback`.replace(
              /[\\/:*?"<>|]+/g,
              " ",
            )}
            header={[
              ...(named ? ["Name", "ITS number"] : []),
              ...questions.map((question) => question.label),
            ]}
            rows={responses.map((response) => [
              ...(named ? [response.name, response.its] : []),
              ...questions.map(
                (question) =>
                  response.answers
                    .find((a) => a.questionId === question.id)
                    ?.values.join(", ") ?? "",
              ),
            ])}
          />
        )}
      </div>

      {!canView ? null : responses.length === 0 ? (
        <p className="text-muted-foreground">No feedback yet.</p>
      ) : (
        questions.map((question) => (
          <Card key={question.id}>
            <CardHeader>
              <CardTitle>{question.label}</CardTitle>
              <CardDescription>{question.answered} answered</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {question.average !== null && (
                <p className="text-3xl font-semibold">
                  {question.average.toFixed(1)}
                  <span className="text-base font-normal text-muted-foreground">
                    {" "}
                    average
                  </span>
                </p>
              )}
              {question.counts && (
                <table className="w-full">
                  <tbody>
                    {question.counts.map(({ choice, count }) => (
                      <tr key={choice}>
                        <th className="py-1 pr-3 text-left font-normal">
                          {choice}
                        </th>
                        <td className="w-1/2">
                          <div
                            className="h-2 rounded-r bg-primary"
                            style={{
                              width: `${(count / (question.answered || 1)) * 100}%`,
                            }}
                          />
                        </td>
                        <td className="pl-3 text-right tabular-nums">
                          {count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {question.texts.length > 0 && (
                <ul className="flex flex-col divide-y">
                  {question.texts.map((answer, i) => (
                    <li key={i} className="py-2">
                      <p className="whitespace-pre-wrap">{answer.text}</p>
                      {answer.name && (
                        <p className="text-muted-foreground">{answer.name}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </>
  );
}
