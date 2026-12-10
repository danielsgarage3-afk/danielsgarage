"use client";

import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { matchesSmartSearch } from "@/lib/textSearch";

export interface ColumnDef<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  exportValue?: (row: T) => string | number;
  sortable?: boolean;
  className?: string;
}

export interface PdfColumnDef<T> {
  header: string;
  value: (row: T) => string | number;
  align?: "left" | "center" | "right";
  width?: number;
}

export interface PdfSummaryCard {
  label: string;
  value: string;
  accent?: "dark" | "orange" | "emerald" | "rose" | "blue";
}

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  pageSize?: number;
  exportTitle?: string;
  pdfTitle?: string;
  pdfSubtitle?: string;
  pdfOrganization?: string;
  pdfColumns?: PdfColumnDef<T>[];
  pdfSummary?: (filteredRows: T[]) => PdfSummaryCard[];
  emptyMessage?: string;
  filters?: React.ReactNode;
}

export default function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  searchPlaceholder = "Buscar...",
  pageSize = 10,
  exportTitle = "reporte",
  pdfTitle,
  pdfSubtitle,
  pdfOrganization = "Taller Pro",
  pdfColumns,
  pdfSummary,
  emptyMessage = "No se encontraron registros.",
  filters,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const filtered = useMemo(() => {
    const q = search.trim();
    let rows = data;
    if (q) {
      rows = data.filter((row) => {
        const combined = columns
          .map((col) => {
            const val = col.exportValue ? col.exportValue(row) : row[col.key];
            return String(val ?? "");
          })
          .join(" ");
        return matchesSmartSearch(combined, q);
      });
    }
    if (sortKey) {
      rows = [...rows].sort((a, b) => {
        const va = String(a[sortKey] ?? "");
        const vb = String(b[sortKey] ?? "");
        const na = Number(va);
        const nb = Number(vb);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) {
          return sortDir === "asc" ? na - nb : nb - na;
        }
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      });
    }
    return rows;
  }, [data, columns, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const handleExportCsv = () => {
    const exportCols = columns.filter((c) => c.key !== "acciones");
    const header = exportCols.map((c) => `"${c.header}"`).join(",");
    const lines = filtered.map((row) =>
      exportCols
        .map((c) => {
          const val = c.exportValue ? c.exportValue(row) : row[c.key];
          return `"${String(val ?? "").replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csv = "\uFEFF" + [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportTitle}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const colsForPdf: PdfColumnDef<T>[] = pdfColumns
      ? pdfColumns
      : columns
          .filter((c) => c.key !== "acciones")
          .map((c) => ({
            header: c.header,
            value: (row: T) =>
              c.exportValue ? c.exportValue(row) : String(row[c.key] ?? "—"),
          }));

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;
    const reportTitle = (
      pdfTitle || `REPORTE DE ${exportTitle.replace(/[_-]+/g, " ")}`
    ).toUpperCase();
    const nowStr = new Date().toLocaleString("es-PE");

    // Banda superior corporativa
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 24, "F");
    doc.setFillColor(255, 85, 0);
    doc.rect(0, 24, pageWidth, 1.3, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 138, 76);
    doc.text(`${pdfOrganization.toUpperCase()}  ·  REPORTE OFICIAL`, margin, 7.5);

    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text(reportTitle, margin, 15);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      pdfSubtitle || "Listado detallado generado desde el sistema de gestión",
      margin,
      20.5
    );

    // Metadatos a la derecha de la banda
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    doc.text(`Emitido: ${nowStr}`, pageWidth - margin, 11, { align: "right" });
    doc.text(
      search.trim()
        ? `Búsqueda: "${search.trim()}"`
        : "Alcance: Registros filtrados",
      pageWidth - margin,
      16.5,
      { align: "right" }
    );

    // Tarjetas KPI resumen
    const summaryCards: PdfSummaryCard[] = pdfSummary
      ? pdfSummary(filtered)
      : [
          {
            label: "TOTAL DE REGISTROS",
            value: String(filtered.length),
            accent: "orange",
          },
          {
            label: "FECHA DE EMISIÓN",
            value: new Date().toLocaleDateString("es-PE"),
            accent: "dark",
          },
        ];

    let startY = 30;
    if (summaryCards.length > 0) {
      const cardGap = 3.5;
      const cardW =
        (contentWidth - cardGap * (summaryCards.length - 1)) /
        summaryCards.length;
      const cardH = 14.5;

      const accentColors: Record<
        NonNullable<PdfSummaryCard["accent"]>,
        [number, number, number]
      > = {
        dark: [30, 41, 59],
        orange: [255, 85, 0],
        emerald: [5, 150, 105],
        rose: [225, 29, 72],
        blue: [37, 99, 235],
      };

      summaryCards.forEach((card, idx) => {
        const x = margin + idx * (cardW + cardGap);
        const rgb = accentColors[card.accent ?? "dark"];

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, startY, cardW, cardH, 1.8, 1.8, "FD");

        // Barra lateral de color
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.roundedRect(x, startY, 1.6, cardH, 0.8, 0.8, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(card.label.toUpperCase(), x + 4.2, startY + 5.2);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(card.value, x + 4.2, startY + 11.4);
      });

      startY += cardH + 5.5;
    }

    const head = [colsForPdf.map((c) => c.header)];
    const body = filtered.map((row) =>
      colsForPdf.map((c) => String(c.value(row) ?? "—"))
    );

    const columnStyles: Record<
      number,
      { halign?: "left" | "center" | "right"; cellWidth?: number }
    > = {};
    colsForPdf.forEach((c, idx) => {
      if (c.align || c.width) {
        columnStyles[idx] = {
          ...(c.align ? { halign: c.align } : {}),
          ...(c.width ? { cellWidth: c.width } : {}),
        };
      }
    });

    autoTable(doc, {
      startY,
      margin: { left: margin, right: margin, bottom: 16 },
      head,
      body,
      theme: "grid",
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
        cellPadding: 2.8,
        lineColor: [30, 41, 59],
      },
      styles: {
        fontSize: 8,
        cellPadding: 2.6,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        overflow: "linebreak",
        valign: "middle",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles,
      didParseCell: (hookData) => {
        if (hookData.section === "body") {
          const headerName =
            colsForPdf[hookData.column.index]?.header.toLowerCase() ?? "";
          if (headerName.includes("estado")) {
            const val = String(hookData.cell.raw ?? "").toLowerCase();
            hookData.cell.styles.fontStyle = "bold";
            if (val.includes("anulad") || val.includes("inactiv") || val.includes("bloquead")) {
              hookData.cell.styles.textColor = [220, 38, 38];
            } else if (val.includes("entregad") || val.includes("activ")) {
              hookData.cell.styles.textColor = [5, 150, 105];
            } else if (val.includes("reparad")) {
              hookData.cell.styles.textColor = [37, 99, 235];
            } else if (val.includes("diagn")) {
              hookData.cell.styles.textColor = [8, 145, 178];
            } else {
              hookData.cell.styles.textColor = [217, 119, 6];
            }
          }
        }
      },
      didDrawPage: () => {
        const pageCount = doc.getNumberOfPages();
        const currentPageNum = doc.getCurrentPageInfo().pageNumber;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `${pdfOrganization} · Reporte generado el ${nowStr}`,
          margin,
          pageHeight - 6.5
        );
        doc.text(
          `Página ${currentPageNum} de ${pageCount}`,
          pageWidth - margin,
          pageHeight - 6.5,
          { align: "right" }
        );
      },
    });

    doc.save(`${exportTitle}.pdf`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2.5 print:hidden">
        <div className="order-1 min-w-0 flex-1 sm:w-auto sm:flex-none">
          <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
            Buscar
          </label>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-[#ff5500] focus:ring-2 focus:ring-[#ff5500]/20 sm:w-56"
          />
        </div>

        {filters && (
          <div className="order-3 w-full sm:order-2 sm:w-auto">{filters}</div>
        )}

        <div className="order-2 flex shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200/90 bg-slate-50/90 p-1 shadow-xs sm:order-3 sm:ml-auto sm:w-auto sm:justify-start sm:gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            title="Exportar tabla a Excel (CSV)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-600/80 bg-gradient-to-b from-emerald-500 to-emerald-600 px-0 text-xs font-semibold tracking-tight text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:from-emerald-600 hover:to-emerald-700 hover:shadow-sm active:translate-y-0 sm:w-auto sm:px-3"
          >
            <i className="fa-solid fa-file-excel text-[13px]" />
            <span className="hidden sm:inline">Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            title="Descargar reporte global en PDF"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-600/80 bg-gradient-to-b from-rose-500 to-rose-600 px-0 text-xs font-semibold tracking-tight text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:from-rose-600 hover:to-rose-700 hover:shadow-sm active:translate-y-0 sm:w-auto sm:px-3"
          >
            <i className="fa-solid fa-file-pdf text-[13px]" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Imprimir vista actual"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-800/80 bg-gradient-to-b from-slate-700 to-slate-800 px-0 text-xs font-semibold tracking-tight text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:from-slate-800 hover:to-slate-900 hover:shadow-sm active:translate-y-0 sm:w-auto sm:px-3"
          >
            <i className="fa-solid fa-print text-[13px]" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable !== false && handleSort(col.key)}
                  className={`whitespace-nowrap border-b border-slate-200 px-3 py-2.5 md:whitespace-normal md:px-4 md:py-3 ${
                    col.sortable !== false ? "cursor-pointer select-none hover:bg-slate-100" : ""
                  } ${col.className ?? ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{col.header}</span>
                    {sortKey === col.key && (
                      <i
                        className={`fa-solid ${
                          sortDir === "asc" ? "fa-sort-up" : "fa-sort-down"
                        } text-[#ff5500]`}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paginated.map((row, idx) => (
                <tr key={String(row.id ?? idx)} className="hover:bg-slate-50/70">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`whitespace-nowrap px-3 py-2.5 text-slate-700 md:whitespace-normal md:px-4 md:py-3 ${col.className ?? ""}`}
                    >
                      {col.render ? col.render(row) : String(row[col.key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 sm:justify-between">
        <div>
          Mostrando{" "}
          {filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} a{" "}
          {Math.min(currentPage * pageSize, filtered.length)} de{" "}
          {filtered.length} registros
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer rounded border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Anterior
          </button>
          <span className="px-2 font-medium text-slate-700">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer rounded border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  );
}
