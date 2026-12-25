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

  const stem = `hanami-error-report${parsed.data.batch_code ? `-${parsed.data.batch_code}` : ""}`;
  if (parsed.data.format === "csv") {
    const header = ["Sheet", "Dòng", "Cột", "Mã", "Mức độ", "Giá trị", "Nguyên nhân", "Hướng dẫn sửa"]
      .map(csvEscape)
      .join(",");
    const lines = parsed.data.issues.map((i) =>
      [i.sheet ?? "", String(i.row), i.column, i.code, i.severity === "error" ? "Lỗi" : "Cảnh báo", i.value ?? "", i.reason_vi, i.guidance_vi]
        .map(csvEscape)
        .join(","),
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
  const ws = wb.addWorksheet("BaoCaoLoi", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Sheet", key: "sheet", width: 16 },
    { header: "Dòng", key: "row", width: 8 },
    { header: "Cột", key: "column", width: 18 },
    { header: "Mã học liệu", key: "code", width: 20, style: { numFmt: "@" } },
    { header: "Mức độ", key: "severity", width: 12 },
    { header: "Giá trị", key: "value", width: 24 },
    { header: "Nguyên nhân", key: "reason", width: 42 },
    { header: "Hướng dẫn sửa", key: "guidance", width: 42 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC53D58" } };
  for (const i of parsed.data.issues) {
    ws.addRow({
      sheet: sanitizeSpreadsheetCell(i.sheet ?? ""),
      row: i.row,
      column: sanitizeSpreadsheetCell(i.column),
      code: sanitizeSpreadsheetCell(i.code),
      severity: i.severity === "error" ? "Lỗi" : "Cảnh báo",
      value: sanitizeSpreadsheetCell(i.value ?? ""),
      reason: sanitizeSpreadsheetCell(i.reason_vi),
      guidance: sanitizeSpreadsheetCell(i.guidance_vi),
    });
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
