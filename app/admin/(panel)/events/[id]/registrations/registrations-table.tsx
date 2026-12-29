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
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadExcel } from "@/lib/download-excel";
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
  /** Where their payment screenshot is stored, or "". */
  paymentProof: string;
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
        sentPayment={!!row.original.paymentRef || !!row.original.paymentProof}
      />
    ),
  }),
]);

// For people who may look but not approve or cancel.
const viewColumns = columns.filter((column) => column.id !== "actions");

function PaymentNote({ row }: { row: RegistrationRow }) {
  if (!row.amountDue) return null;
  // Walk-ins pay the organizer at the door.
  const state = row.paymentRef
    ? `UTR ${row.paymentRef}`
    : row.walkIn
      ? "at the door"
      : row.paymentProof
        ? ""
        : row.status === "confirmed"
          ? "no screenshot"
          : "not paid";
  return (
    <p className="text-muted-foreground">
      ₹{row.amountDue}
      {state && ` · ${state}`}
      {row.paymentProof && (
        <a
          href={`/admin/files/${row.paymentProof}`}
          target="_blank"
          rel="noreferrer"
          className="block text-primary underline"
        >
          Payment screenshot
        </a>
      )}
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
  canManage,
}: {
  canManage: boolean;
  rows: RegistrationRow[];
  /** One Excel column each, holding the answer to any of its questions. */
  questions: { ids: string[]; label: string }[];
  fileName: string;
}) {
  const shownColumns = canManage ? columns : viewColumns;
  const table = useTable({
    features,
    columns: shownColumns,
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
        "Payment screenshot",
        ...questions.map((question) => question.label),
      ];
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
        original.paymentProof ? "Yes" : "",
        ...questions.map(
          (question) =>
            original.answers.find((a) => question.ids.includes(a.questionId))
              ?.answer ?? "",
        ),
      ]);
      await downloadExcel(fileName, header, body);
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
        <Select
          aria-label="Filter by status"
          value={String(statusColumn?.getFilterValue() ?? "")}
          options={[
            { value: "", label: "All statuses" },
            ...registrationStatuses.map((status) => ({
              value: status,
              label: statuses[status].label,
            })),
          ]}
          onValueChange={(status) => statusColumn?.setFilterValue(status)}
        />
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
              <TableCell colSpan={shownColumns.length}>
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
