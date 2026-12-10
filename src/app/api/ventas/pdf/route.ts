import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion } from "@/lib/config";
import { prisma, withDbRetry } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const idParam = request.nextUrl.searchParams.get("id");
  const id = Number(idParam);
  if (!id || Number.isNaN(id)) {
    return NextResponse.json({ error: "ID de venta inválido." }, { status: 400 });
  }

  try {
    const [venta, sistema] = await withDbRetry(() =>
      Promise.all([
        prisma.venta.findUnique({
          where: { id },
          include: {
            cliente: true,
            usuario: { select: { nombre: true } },
            detalles: {
              include: { producto: true },
              orderBy: { id: "asc" },
            },
          },
        }),
        obtenerConfiguracion(),
      ])
    );

    if (!venta) {
      return NextResponse.json({ error: "Venta no encontrada." }, { status: 404 });
    }

    const numComprobante = String(venta.id).padStart(6, "0");
    const fileName = `VENTA-${numComprobante}.pdf`;
    const moneda = sistema.simbolo_moneda || "$";
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;

    // 1. Cabecera izquierda: Datos del taller
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(
      (sistema.nombre_sistema || "TALLER MECÁNICO").toUpperCase(),
      margin,
      19
    );

    if (venta.estado === "anulada") {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(220, 38, 38);
      doc.text(
        `VENTA ANULADA${venta.motivo_anulacion ? ` — ${venta.motivo_anulacion}` : ""}`,
        margin,
        12
      );
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    let leftY = 25;
    if (sistema.direccion) {
      const dirLines = doc.splitTextToSize(sistema.direccion, 95);
      doc.text(dirLines, margin, leftY);
      leftY += dirLines.length * 4.5;
    }
    if (sistema.telefono) {
      doc.text(`Tel: ${sistema.telefono}`, margin, leftY);
      leftY += 4.5;
    }
    if (sistema.email) {
      doc.text(`Email: ${sistema.email}`, margin, leftY);
    }

    // 2. Cabecera derecha: Recuadro formal tipo Factura ("NOTA DE VENTA")
    const boxW = 76;
    const boxX = pageWidth - margin - boxW;
    const boxY = 12;
    const boxH = 31;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, "FD");

    // Banda superior del recuadro
    doc.setFillColor(15, 23, 42);
    doc.rect(boxX, boxY, boxW, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text("NOTA DE VENTA", boxX + boxW / 2, boxY + 5.5, {
      align: "center",
    });

    // Cintillo aclaratorio: SIN VALOR TRIBUTARIO
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(254, 202, 202);
    doc.setLineWidth(0.2);
    doc.rect(boxX + 3, boxY + 10, boxW - 6, 5.2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(185, 28, 28);
    doc.text(
      "SIN VALOR TRIBUTARIO · NO ES FACTURA",
      boxX + boxW / 2,
      boxY + 13.6,
      { align: "center" }
    );

    // Número de comprobante y fecha
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(255, 85, 0);
    doc.text(`N° ${numComprobante}`, boxX + boxW / 2, boxY + 21.5, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const fechaStr = new Date(venta.fecha ?? new Date()).toLocaleString("es-PE");
    doc.text(`Emisión: ${fechaStr}`, boxX + boxW / 2, boxY + 27.5, {
      align: "center",
    });

    // Línea separadora
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(margin, 47, pageWidth - margin, 47);

    // 3. Recuadro Datos del Cliente y Operación
    const clientY = 51;
    const clientH = 24;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, clientY, contentWidth, clientH, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("DATOS DEL CLIENTE", margin + 4, clientY + 5.5);
    doc.text("DETALLE DE OPERACIÓN", margin + contentWidth * 0.6, clientY + 5.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      venta.cliente?.nombre || "Público General",
      margin + 4,
      clientY + 11.5
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const cliContacto = [
      venta.cliente?.telefono ? `Tel: ${venta.cliente.telefono}` : null,
      venta.cliente?.email ? `Email: ${venta.cliente.email}` : null,
    ]
      .filter(Boolean)
      .join("  ·  ");
    doc.text(
      cliContacto || "Venta de mostrador / Consumidor final",
      margin + 4,
      clientY + 16.5
    );
    if (venta.cliente?.direccion) {
      doc.text(
        `Dir: ${venta.cliente.direccion}`,
        margin + 4,
        clientY + 21
      );
    }

    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Atendido por: ${venta.usuario?.nombre || user.nombre}`,
      margin + contentWidth * 0.6,
      clientY + 11.5
    );
    doc.text(
      "Condición: Contado · Pagado",
      margin + contentWidth * 0.6,
      clientY + 16.5
    );
    doc.text(
      `Moneda: ${sistema.moneda || "USD"} (${moneda})`,
      margin + contentWidth * 0.6,
      clientY + 21
    );

    // 4. Tabla de Productos
    const tableBody = venta.detalles.map((d) => [
      d.producto.codigo || `ID-${d.producto_id}`,
      d.producto.nombre,
      String(d.cantidad),
      `${moneda}${Number(d.precio_unitario).toFixed(2)}`,
      `${moneda}${Number(d.subtotal).toFixed(2)}`,
    ]);

    autoTable(doc, {
      startY: clientY + clientH + 6,
      margin: { left: margin, right: margin, bottom: 25 },
      head: [["Código", "Descripción", "Cant.", "P. Unitario", "Subtotal"]],
      body: tableBody,
      theme: "grid",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8.5,
        cellPadding: 3,
      },
      styles: {
        fontSize: 9,
        cellPadding: 2.8,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.25,
        valign: "middle",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        0: { cellWidth: 26, fontStyle: "bold" },
        1: { halign: "left" },
        2: { halign: "center", cellWidth: 18 },
        3: { halign: "right", cellWidth: 28 },
        4: { halign: "right", cellWidth: 30, fontStyle: "bold" },
      },
    });

    const tableEndY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? clientY + clientH + 40;

    // 5. Bloque de Totales a la derecha
    const totalsY = tableEndY + 6;
    const totalsW = 74;
    const totalsX = pageWidth - margin - totalsW;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(totalsX, totalsY, totalsW, 10, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("SUBTOTAL:", totalsX + 4, totalsY + 6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${moneda}${Number(venta.total).toFixed(2)}`,
      totalsX + totalsW - 4,
      totalsY + 6.5,
      { align: "right" }
    );

    // Total pagado en recuadro oscuro
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(totalsX, totalsY + 11.5, totalsW, 12, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text("TOTAL PAGADO:", totalsX + 4, totalsY + 19);
    doc.setFontSize(12);
    doc.setTextColor(255, 138, 76);
    doc.text(
      `${moneda}${Number(venta.total).toFixed(2)}`,
      totalsX + totalsW - 4,
      totalsY + 19,
      { align: "right" }
    );

    // 6. Mensaje del taller y Aviso legal claro
    const noticeY = Math.min(totalsY + 32, pageHeight - 36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      sistema.mensaje_ticket || "¡Gracias por su preferencia!",
      margin,
      noticeY
    );

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, noticeY + 4, contentWidth, 14, 1.8, 1.8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(185, 28, 28);
    doc.text(
      "AVISO IMPORTANTE: DOCUMENTO INTERNO SIN VALOR TRIBUTARIO",
      margin + 4,
      noticeY + 9.5
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      "Esta Nota de Venta sirve únicamente como comprobante interno de entrega, control y respaldo del taller. No constituye factura electrónica ni crédito fiscal.",
      margin + 4,
      noticeY + 14.2
    );

    const pdfBuffer = doc.output("arraybuffer");

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/ventas/pdf error:", err);
    return NextResponse.json(
      { error: "Error al generar el comprobante PDF." },
      { status: 500 }
    );
  }
}
