/**
 * Saves rows as an Excel file, in the browser. Every value is written as text,
 * so numbers stay as typed and a visitor's input never runs as a formula.
 */
export async function downloadExcel(
  fileName: string,
  header: string[],
  rows: string[][],
) {
  // Loaded on demand so pages do not carry it.
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  await writeExcelFile(
    [
      header.map((value) => ({ value, fontWeight: "bold" as const })),
      ...rows,
    ],
    { columns: header.map(() => ({ width: 24 })), stickyRowsCount: 1 },
  ).toFile(`${fileName}.xlsx`);
}
