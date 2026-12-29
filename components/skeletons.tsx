// What each page looks like while it loads: the same layout, in placeholder
// shapes, so nothing jumps when the content arrives. Widths are fixed, never
// random, because these are part of the page that is prerendered.
import type { ReactNode } from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

const lineWidths = ["w-3/4", "w-1/2", "w-2/3", "w-5/12", "w-7/12"];

/** Announces what is loading to screen readers; the shapes are hidden from them. */
export function Loading({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={cn("flex flex-col gap-6", className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A back link, a large title and, if asked, a line under it. */
export function TitleSkeleton({
  back = false,
  subtitle = false,
}: {
  back?: boolean;
  subtitle?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      {back && <Skeleton className="h-5 w-28" />}
      <Skeleton className="h-9 w-56 max-w-full" />
      {subtitle && <Skeleton className="h-4 w-72 max-w-full" />}
    </div>
  );
}

export function LinesSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-4", lineWidths[i % lineWidths.length])} />
      ))}
    </div>
  );
}

/** Rows of checkboxes with their labels. */
export function ChecksSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-2.5">
          <Skeleton className="size-[1.125rem] rounded-[0.375rem]" />
          <Skeleton className={cn("h-4", lineWidths[i % lineWidths.length])} />
        </div>
      ))}
    </div>
  );
}

/** Labels and fields, then the button. */
export function FormSkeleton({
  fields = 4,
  button = true,
}: {
  fields?: number;
  button?: boolean;
}) {
  return (
    <div className="flex flex-col gap-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className={cn("h-4", i % 2 ? "w-40" : "w-28")} />
          <Skeleton className="h-11 w-full rounded-[0.875rem] md:h-10" />
        </div>
      ))}
      {button && <Skeleton className="h-11 w-36" />}
    </div>
  );
}

/** One sheet of glass with a header row and rows, like the tables. */
export function TableSkeleton({
  rows = 5,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="glass flex flex-col rounded-[1.5rem] px-5">
      {Array.from({ length: rows + 1 }, (_, row) => (
        <div
          key={row}
          className="flex items-center gap-6 border-b border-foreground/[0.07] py-4 last:border-0"
        >
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton
              key={column}
              className={cn(
                row === 0 ? "h-3" : "h-4",
                column === 0 ? "flex-[2]" : "flex-1",
                column > 1 && "max-sm:hidden",
                row > 0 && (row + column) % 3 === 0 && "max-w-[60%]",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** The form builder: its floating save bar, then a section of question cards. */
export function FormBuilderSkeleton() {
  return (
    <>
      <div className="glass flex justify-between rounded-full p-1.5">
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="flex flex-col gap-3 rounded-[2rem] bg-foreground/[0.035] p-3 ring-1 ring-foreground/[0.06]">
        <Skeleton className="h-11 w-full rounded-[0.875rem]" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="glass flex flex-col gap-3 rounded-[1.75rem] p-5">
            <div className="flex gap-3">
              <Skeleton className="h-11 flex-1 rounded-[0.875rem]" />
              <Skeleton className="h-11 w-40 rounded-[0.875rem] max-sm:hidden" />
            </div>
            <Skeleton className="h-11 w-full rounded-[0.875rem]" />
            <div className="flex justify-between">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-8 w-28" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** An event card on the home page: a banner with its glass caption. */
export function EventCardSkeleton() {
  return (
    <div className="relative">
      <Skeleton className="aspect-[4/3] w-full rounded-[1.75rem] sm:aspect-[16/9]" />
      <div className="glass absolute inset-x-2 bottom-2 flex flex-col gap-2.5 rounded-[1.25rem] px-4 py-4">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-5/12" />
      </div>
    </div>
  );
}

/** The public event page: banner, the overlapping title panel, the form. */
export function EventPageSkeleton() {
  return (
    <Loading label="Loading the event">
      <Skeleton className="aspect-[16/9] w-full rounded-[2rem]" />
      <div className="glass relative mx-2 -mt-20 flex flex-col gap-3 rounded-[1.75rem] p-5 sm:mx-6">
        <Skeleton className="h-9 w-3/4" />
        <LinesSkeleton lines={3} />
      </div>
      <div className="glass rounded-[1.75rem] p-5">
        <FormSkeleton fields={4} />
      </div>
    </Loading>
  );
}

/** The ticket: a pass with its title, QR code and the person's name. */
export function TicketSkeleton() {
  return (
    <Loading label="Loading your ticket">
      <div className="glass flex flex-col items-center gap-4 rounded-[1.75rem] p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="size-64 max-w-full rounded-2xl" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-52" />
      </div>
    </Loading>
  );
}
