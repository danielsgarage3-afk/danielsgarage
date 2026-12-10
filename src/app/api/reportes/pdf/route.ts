import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion } from "@/lib/config";
import { getReporteGerencialData } from "@/lib/reportesData";

export async function GET(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (user.rol !== "admin") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const now = new Date();
  const defaultDesde = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const defaultHasta = now.toISOString().slice(0, 10);

  const desde = request.nextUrl.searchParams.get("desde") || defaultDesde;
  const hasta = request.nextUrl.searchParams.get("hasta") || defaultHasta;

  try {
    const [data, sistema] = await Promise.all([
      getReporteGerencialData(desde, hasta),
      obtenerConfiguracion(),
    ]);

    const moneda = sistema.simbolo_moneda || "$";
    const org = sistema.nombre_sistema || "Taller Pro";
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;
    const fmtMoney = (n: number) => `${moneda}${n.toFixed(2)}`;

    // Banda superior corporativa
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 24, "F");
    doc.setFillColor(255, 85, 0);
    doc.rect(0, 24, pageWidth, 1.3, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 138, 76);
    doc.text(`${org.toUpperCase()}  ·  CENTRO DE REPORTES`, margin, 7.5);

    doc.setFontSize(14.5);
    doc.setTextColor(255, 255, 255);
    doc.text("REPORTE GERENCIAL Y FINANCIERO", margin, 14.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`Periodo analizado: ${desde} al ${hasta}`, margin, 20.5);

    doc.setFontSize(8);
    doc.text(
      `Emitido: ${new Date().toLocaleString("es-PE")}`,
      pageWidth - margin,
      14,
      { align: "right" }
    );

    // Tarjetas KPI (4 en fila)
    const cards = [
      {
        label: "INGRESOS TALLER",
        value: fmtMoney(data.balance.ingresos_taller),
        sub: `${data.balance.ordenes_entregadas_count} órdenes entregadas`,
        rgb: [37, 99, 235] as [number, number, number],
      },
      {
        label: "VENTAS POS",
        value: fmtMoney(data.balance.ingresos_pos),
        sub: `${data.balance.ventas_pos_count} tickets emitidos`,
        rgb: [16, 185, 129] as [number, number, number],
      },
      {
        label: "GASTOS OPERATIVOS",
        value: fmtMoney(data.balance.gastos_totales),
        sub: `${data.balance.gastos_count} egresos registrados`,
        rgb: [225, 29, 72] as [number, number, number],
      },
      {
        label: "UTILIDAD NETA",
        value: fmtMoney(data.balance.utilidad_neta),
        sub: `Margen: ${data.balance.margen_pct.toFixed(1)}%`,
        rgb: [255, 85, 0] as [number, number, number],
      },
    ];

    const cardGap = 3;
    const cardW = (contentWidth - cardGap * 3) / 4;
    const cardH = 18;
    const cardsY = 29.5;

    cards.forEach((c, idx) => {
      const x = margin + idx * (cardW + cardGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, cardsY, cardW, cardH, 1.5, 1.5, "FD");
      doc.setFillColor(c.rgb[0], c.rgb[1], c.rgb[2]);
      doc.roundedRect(x, cardsY, 1.4, cardH, 0.7, 0.7, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(c.label, x + 3.5, cardsY + 4.8);

      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(c.value, x + 3.5, cardsY + 10.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(c.sub, x + 3.5, cardsY + 15.2);
    });

    let cursorY = cardsY + cardH + 7;

    // Sección 1: Resumen Operativo e Inventario
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("1. DESGLOSE FINANCIERO E INVENTARIO ACTUAL", margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [["Concepto", "Detalle", "Monto"]],
      body: [
        [
          "Mano de Obra (Órdenes entregadas)",
          `${data.balance.ordenes_entregadas_count} servicios finalizados`,
          fmtMoney(data.balance.mano_obra_taller),
        ],
        [
          "Repuestos en Taller (Órdenes entregadas)",
          "Consumo en reparaciones entregadas",
          fmtMoney(data.balance.repuestos_taller),
        ],
        [
          "Ventas Mostrador (POS)",
          `${data.balance.ventas_pos_count} tickets de venta`,
          fmtMoney(data.balance.ingresos_pos),
        ],
        [
          "Cartera en Proceso (Por cobrar / entregar)",
          `${data.balance.ordenes_activas_count} órdenes activas en taller`,
          fmtMoney(data.balance.por_cobrar_taller),
        ],
        [
          "Capital en Inventario (Costo / Venta)",
          `${data.inventario.total_unidades} uds. en ${data.inventario.total_productos} productos`,
          `${fmtMoney(data.inventario.capital_costo)} / ${fmtMoney(data.inventario.valor_venta)}`,
        ],
      ],
      theme: "grid",
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: {
        2: { halign: "right", fontStyle: "bold", cellWidth: 42 },
      },
    });

    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? cursorY + 30) + 7;

    // Sección 2: Gastos por Categoría
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("2. GASTOS POR CATEGORÍA EN EL PERIODO", margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [["Categoría", "Registros", "% del Gasto", "Monto Total"]],
      body:
        data.gastosPorCategoria.length > 0
          ? data.gastosPorCategoria.map((g) => [
              g.categoria,
              String(g.cantidad),
              `${g.porcentaje.toFixed(1)}%`,
              fmtMoney(g.monto),
            ])
          : [["Sin gastos registrados en el periodo", "0", "0%", fmtMoney(0)]],
      theme: "grid",
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: {
        1: { halign: "center", cellWidth: 24 },
        2: { halign: "right", cellWidth: 28 },
        3: { halign: "right", fontStyle: "bold", cellWidth: 32 },
      },
    });

    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? cursorY + 25) + 7;

    // Sección 3: Alertas de Stock Crítico para Reposición
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `3. PRODUCTOS CON STOCK CRÍTICO O AGOTADO (${data.inventario.criticos_count})`,
      margin,
      cursorY
    );
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, bottom: 16 },
      head: [["Código", "Producto", "Stock Actual", "Costo Unit.", "P. Venta"]],
      body:
        data.inventario.stockCritico.length > 0
          ? data.inventario.stockCritico.slice(0, 15).map((p) => [
              p.codigo,
              p.nombre,
              String(p.stock),
              fmtMoney(p.precio_compra),
              fmtMoney(p.precio_venta),
            ])
          : [["—", "Todos los productos tienen stock saludable (> 5)", "—", "—", "—"]],
      theme: "grid",
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: {
        0: { cellWidth: 24, fontStyle: "bold" },
        2: { halign: "center", cellWidth: 24, fontStyle: "bold" },
        3: { halign: "right", cellWidth: 24 },
        4: { halign: "right", cellWidth: 24 },
      },
      didDrawPage: () => {
        const pageCount = doc.getNumberOfPages();
        const pageNum = doc.getCurrentPageInfo().pageNumber;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`${org} · Reporte Gerencial`, margin, pageHeight - 6.5);
        doc.text(`Página ${pageNum} de ${pageCount}`, pageWidth - margin, pageHeight - 6.5, {
          align: "right",
        });
      },
    });

    const pdfBuffer = doc.output("arraybuffer");
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="REPORTE_${desde}_AL_${hasta}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/reportes/pdf error:", err);
    return NextResponse.json(
      { error: "Error al generar el reporte PDF." },
      { status: 500 }
    );
  }
}
