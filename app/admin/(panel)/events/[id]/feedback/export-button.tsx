"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadExcel } from "@/lib/download-excel";

export function ExportButton({
  fileName,
  header,
  rows,
}: {
  fileName: string;
  header: string[];
  rows: string[][];
}) {
  return (
    <Button
      variant="outline"
      className="self-start"
      onClick={async () => {
        try {
          await downloadExcel(fileName, header, rows);
        } catch {
          toast.error("Could not create the Excel file");
        }
      }}
    >
      Export to Excel
    </Button>
  );
}
