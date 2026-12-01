import { buildCsv, downloadCsv } from "@/lib/csv";
import { Button } from "@/components/ui/button";

/** Export button: `rows()` returns the header row and the data rows; the file is UTF-8 with BOM and `;` separated. */
export function CsvExportButton({ label, filename, rows }: { label: string; filename: string; rows: () => (string | number)[][] }) {
  return <Button variant="primary" onClick={() => downloadCsv(filename, buildCsv(rows()))}>{label}</Button>;
}
