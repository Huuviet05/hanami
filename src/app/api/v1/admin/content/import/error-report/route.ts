import { getAdminI18n } from "@/i18n/admin";
import { diagnosticError } from "@/features/content/diagnostics";
import ExcelJS from "exceljs";
import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { sanitizeSpreadsheetCell } from "@/features/content/shared/text";

const headersBase = { "Cache-Control": "private, no-store" };

const issueSchema = z.object({
  sheet: z.string().optional(),
  row: z.number(),
  column: z.string(),
  code: z.string(),
  value: z.string().optional(),
  severity: z.enum(["error", "warning"]),
  reason_vi: z.string(),
  guidance_vi: z.string(),
});

const bodySchema = z.object({
  format: z.enum(["xlsx", "csv"]).default("xlsx"),
  batch_code: z.string().max(40).optional(),
  issues: z.array(issueSchema).max(10_000),
});

function csvEscape(value: string): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers: headersBase });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers: headersBase });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ code: "INVALID_REQUEST", message_vi: "Không tạo được báo cáo lỗi." }, { status: 400, headers: headersBase });
  }

  // Both formats use the same localized diagnostics. Treat cell contents,
  // sheet names and item identifiers as opaque spreadsheet data.
  const tr = await getAdminI18n();
  const rows = parsed.data.issues.map((i) => ({
    sheet: i.sheet ?? "", row: i.row, column: i.column, code: i.code,
    severity: i.severity === "error" ? tr("Lỗi") : tr("Cảnh báo"),
    value: i.value ?? "", reason: diagnosticError(tr, i.reason_vi), guidance: diagnosticError(tr, i.guidance_vi),
  }));
  const stem = `hanami-error-report${parsed.data.batch_code ? `-${parsed.data.batch_code}` : ""}`;
  if (parsed.data.format === "csv") {
    const header = ["Sheet", "Dòng", "Cột", "Mã", "Mức độ", "Giá trị", "Nguyên nhân", "Hướng dẫn sửa"]
      .map((key) => csvEscape(tr(key)))
      .join(",");
    const lines = rows.map((i) =>
      [i.sheet, String(i.row), i.column, i.code, i.severity, i.value, i.reason, i.guidance].map(csvEscape).join(","),
    );
    const csv = `\uFEFF${header}\r\n${lines.join("\r\n")}\r\n`;
    return new Response(csv, {
      status: 200,
      headers: {
        ...headersBase,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${stem}.csv"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(tr("BaoCaoLoi"), { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Sheet", key: "sheet", width: 16 },
    { header: tr("Dòng"), key: "row", width: 8 },
    { header: tr("Cột"), key: "column", width: 18 },
    { header: tr("Mã học liệu"), key: "code", width: 20, style: { numFmt: "@" } },
    { header: tr("Mức độ"), key: "severity", width: 12 },
    { header: tr("Giá trị"), key: "value", width: 24 },
    { header: tr("Nguyên nhân"), key: "reason", width: 42 },
    { header: tr("Hướng dẫn sửa"), key: "guidance", width: 42 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC53D58" } };
  for (const item of rows) {
    ws.addRow(Object.fromEntries(Object.entries(item).map(([key, value]) =>
      [key, typeof value === "string" ? sanitizeSpreadsheetCell(value) : value],
    )));
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      ...headersBase,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${stem}.xlsx"`,
    },
  });
}
