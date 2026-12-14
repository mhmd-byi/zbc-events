"use client";

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type RegistrationStatus,
  registrationStatuses,
} from "@/lib/registration-form";
import { RegistrationActions } from "./registration-actions";
import {
  RegistrationStatusBadge,
  statuses,
} from "./registration-status";

export type RegistrationRow = {
  id: string;
  name: string;
  its: string;
  phone: string;
  email: string;
  status: RegistrationStatus;
  registeredAt: string;
  /** "" when they have not arrived. */
  checkedInAt: string;
  walkIn: boolean;
  amountDue: number;
  paymentRef: string;
  /** Someone else in this event sent the same reference number. */
  sharedRef: boolean;
  answers: {
    questionId: string;
    question: string;
    answer: string;
    /** "" unless the answer is an attached file. */
    fileKey: string;
  }[];
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
    equalsString: filterFn_equalsString,
  },
});

const helper = createColumnHelper<typeof features, RegistrationRow>();

const columns = helper.columns([
  helper.accessor("name", {
    header: "Name",
    cell: ({ row }) => (
      <div className="whitespace-normal">
        {row.original.name}
        {row.original.answers.length > 0 && (
          <details className="text-muted-foreground">
            <summary className="cursor-pointer">Answers</summary>
            <dl className="flex flex-col gap-1 pt-1">
              {row.original.answers.map((answer) => (
                <div key={answer.questionId}>
                  <dt className="font-medium">{answer.question}</dt>
                  <dd className="whitespace-pre-wrap">
                    {answer.fileKey ? (
                      <a
                        href={`/admin/files/${answer.fileKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-primary underline"
                      >
                        {answer.answer}
                      </a>
                    ) : (
                      answer.answer
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    ),
  }),
  helper.accessor("its", { header: "ITS" }),
  helper.accessor((row) => `${row.phone} ${row.email}`, {
    id: "contact",
    header: "Contact",
    cell: ({ row }) => (
      <>
        {row.original.phone}
        <br />
        {row.original.email}
      </>
    ),
  }),
  helper.accessor("status", {
    header: "Status",
    filterFn: "equalsString",
    cell: ({ row }) => (
      <>
        <RegistrationStatusBadge status={row.original.status} />
        <p className="text-muted-foreground">
          {[
            row.original.checkedInAt && "Checked in",
            row.original.walkIn && "Walk-in",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <PaymentNote row={row.original} />
      </>
    ),
  }),
  helper.display({
    id: "actions",
    cell: ({ row }) => (
      <RegistrationActions
        id={row.original.id}
        name={row.original.name}
        status={row.original.status}
        hasFee={row.original.amountDue > 0}
        hasReference={!!row.original.paymentRef}
      />
    ),
  }),
]);

function PaymentNote({ row }: { row: RegistrationRow }) {
  if (!row.amountDue) return null;
  // Walk-ins pay the organizer at the door.
  const state = row.paymentRef
    ? `UTR ${row.paymentRef}`
    : row.walkIn
      ? "at the door"
      : row.status === "confirmed"
        ? "no reference"
        : "not paid";
  return (
    <p className="text-muted-foreground">
      ₹{row.amountDue} · {state}
      {row.sharedRef && (
        <span className="block text-destructive">
          Same number as another person
        </span>
      )}
    </p>
  );
}

export function RegistrationsTable({
  rows,
  questions,
  fileName,
}: {
  rows: RegistrationRow[];
  /** One Excel column each. */
  questions: { id: string; label: string }[];
  fileName: string;
}) {
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    globalFilterFn: "includesString",
    // Search looks at who the person is, not their status.
    getColumnCanGlobalFilter: (column) =>
      ["name", "its", "contact"].includes(column.id),
  });
  const shown = table.getRowModel().rows;
  const statusColumn = table.getColumn("status");

  async function exportShown() {
    try {
      // Loaded on demand so the page does not carry it.
      const { default: writeExcelFile } = await import(
        "write-excel-file/browser"
      );
      const header = [
        "Name",
        "ITS number",
        "Phone",
        "Email",
        "Status",
        "Registered",
        "Checked in",
        "Walk-in",
        "Fee",
        "UPI reference",
        ...questions.map((question) => question.label),
      ];
      // Every value is written as text, so Excel keeps numbers as typed and
      // never runs a visitor's input as a formula.
      const body = shown.map(({ original }) => [
        original.name,
        original.its,
        original.phone,
        original.email,
        statuses[original.status].label,
        original.registeredAt,
        original.checkedInAt,
        original.walkIn ? "Yes" : "No",
        original.amountDue ? String(original.amountDue) : "",
        original.paymentRef,
        ...questions.map(
          (question) =>
            original.answers.find((a) => a.questionId === question.id)
              ?.answer ?? "",
        ),
      ]);
      await writeExcelFile(
        [
          header.map((value) => ({ value, fontWeight: "bold" as const })),
          ...body,
        ],
        { columns: header.map(() => ({ width: 24 })), stickyRowsCount: 1 },
      ).toFile(`${fileName}.xlsx`);
    } catch {
      toast.error("Could not create the Excel file");
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          aria-label="Search registrations"
          placeholder="Search name, ITS, phone or email"
          className="max-w-xs"
          value={String(table.state.globalFilter ?? "")}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
        />
        <NativeSelect
          aria-label="Filter by status"
          value={String(statusColumn?.getFilterValue() ?? "")}
          onChange={(e) => statusColumn?.setFilterValue(e.target.value)}
        >
          <NativeSelectOption value="">All statuses</NativeSelectOption>
          {registrationStatuses.map((status) => (
            <NativeSelectOption key={status} value={status}>
              {statuses[status].label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          variant="outline"
          className="ml-auto"
          disabled={shown.length === 0}
          onClick={exportShown}
        >
          Export {shown.length} to Excel
        </Button>
      </div>

      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder ? null : (
                    <table.FlexRender header={header} />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {shown.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length}>
                No matching registrations.
              </TableCell>
            </TableRow>
          ) : (
            shown.map((row) => (
              <TableRow key={row.id}>
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </>
  );
}
