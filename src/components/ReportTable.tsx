"use client";

import { Download } from "lucide-react";

export function ReportTable({ title, columns, rows, filename }: { title: string; columns: string[]; rows: (string | number)[][]; filename: string }) {
  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + [columns, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `${filename}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  return (
    <section className="card overflow-hidden break-inside-avoid">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h3 className="font-extrabold">{title}</h3>
        <button className="btn btn-sm no-print" onClick={exportCsv} disabled={!rows.length}>
          <Download size={13} /> Excel (CSV)
        </button>
      </div>
      <div className="max-h-80 overflow-auto">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">لا توجد بيانات.</p>
        ) : (
          <table className="w-full">
            <thead className="sticky top-0 bg-soft">
              <tr>
                {columns.map((c) => (
                  <th key={c} className="th">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line/60">
                  {r.map((v, j) => (
                    <td key={j} className="td">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export function PrintButton() {
  return (
    <button className="btn btn-primary no-print" onClick={() => window.print()}>
      طباعة / تصدير PDF
    </button>
  );
}
