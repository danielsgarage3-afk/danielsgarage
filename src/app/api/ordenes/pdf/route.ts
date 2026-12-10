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
    return NextResponse.json({ error: "ID de orden inválido." }, { status: 400 });
  }

  try {
    const [orden, sistema] = await withDbRetry(() =>
      Promise.all([
        prisma.ordenServicio.findUnique({
          where: { id },
          include: {
            cliente: true,
            vehiculo: true,
            repuestos: {
              include: { producto: true },
              orderBy: { id: "asc" },
            },
          },
        }),
        obtenerConfiguracion(),
      ])
    );

    if (!orden) {
      return NextResponse.json({ error: "Orden no encontrada." }, { status: 404 });
    }

    const ticket = `ORD-${String(orden.id).padStart(4, "0")}`;
    const moneda = sistema.simbolo_moneda || "$";
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;

    // Encabezado del taller
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text((sistema.nombre_sistema || "TALLER MECÁNICO").toUpperCase(), margin, 18);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    let headerLeftY = 23;
    if (sistema.direccion) {
      doc.text(sistema.direccion, margin, headerLeftY);
      headerLeftY += 4.5;
    }
    const contacto = [sistema.telefono, sistema.email].filter(Boolean).join(" | ");
    if (contacto) {
      doc.text(contacto, margin, headerLeftY);
    }

    // Bloque derecho: Orden y Ticket
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text("ORDEN DE SERVICIO", pageWidth - margin, 15, { align: "right" });

    doc.setFontSize(18);
    doc.setTextColor(255, 85, 0);
    doc.text(ticket, pageWidth - margin, 22, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const fechaStr = new Date(orden.fecha_recepcion ?? new Date()).toLocaleString("es-PE");
    doc.text(`Fecha: ${fechaStr}`, pageWidth - margin, 27, { align: "right" });

    // Línea divisoria
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.6);
    doc.line(margin, 32, pageWidth - margin, 32);

    // Recuadros Cliente y Vehículo
    const boxY = 37;
    const gap = 6;
    const boxW = (contentWidth - gap) / 2;
    const boxH = 26;

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, boxY, boxW, boxH, 2, 2);
    doc.roundedRect(margin + boxW + gap, boxY, boxW, boxH, 2, 2);

    // Cliente
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("DATOS DEL CLIENTE", margin + 3, boxY + 5);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(orden.cliente.nombre, margin + 3, boxY + 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Tel: ${orden.cliente.telefono || "—"}`, margin + 3, boxY + 16.5);
    doc.text(`Email: ${orden.cliente.email || "—"}`, margin + 3, boxY + 21.5);

    // Vehículo
    const rightBoxX = margin + boxW + gap;
    const vehiculoDesc =
      [
        orden.vehiculo?.tipo || orden.equipo_tipo,
        orden.vehiculo?.marca || orden.equipo_marca,
        orden.vehiculo?.modelo || orden.equipo_modelo,
      ]
        .filter(Boolean)
        .join(" ") || "Vehículo";
    const placa = orden.vehiculo?.placa || orden.equipo_serie || "S/P";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("DATOS DEL VEHÍCULO", rightBoxX + 3, boxY + 5);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(vehiculoDesc, rightBoxX + 3, boxY + 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Placa / Serie: ${placa}`, rightBoxX + 3, boxY + 16.5);
    doc.text(`Estado: ${orden.estado.toUpperCase()}`, rightBoxX + 3, boxY + 21.5);

    // Falla reportada y Diagnóstico
    let currentY = boxY + boxH + 6;
    const fallaLines = doc.splitTextToSize(
      orden.falla_reportada || "Sin falla reportada.",
      contentWidth - 6
    );
    const diagText = orden.observaciones_tecnicas?.trim();
    const diagLines = diagText
      ? doc.splitTextToSize(diagText, contentWidth - 6)
      : [];

    const fallaBlockH =
      10 +
      fallaLines.length * 4.5 +
      (diagLines.length > 0 ? 8 + diagLines.length * 4.5 : 0);

    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, currentY, contentWidth, fallaBlockH, 2, 2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("FALLA REPORTADA:", margin + 3, currentY + 5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(fallaLines, margin + 3, currentY + 10);

    if (diagLines.length > 0) {
      const diagY = currentY + 10 + fallaLines.length * 4.5 + 2;
      doc.setDrawColor(241, 245, 249);
      doc.line(margin + 3, diagY - 1.5, pageWidth - margin - 3, diagY - 1.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("DIAGNÓSTICO / OBSERVACIONES TÉCNICAS:", margin + 3, diagY + 3);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(diagLines, margin + 3, diagY + 8);
    }

    currentY += fallaBlockH + 6;

    // Tabla de repuestos, mano de obra y total
    const rows = orden.repuestos.map((r) => [
      r.producto.nombre,
      String(r.cantidad),
      `${moneda}${Number(r.precio_unitario).toFixed(2)}`,
      `${moneda}${Number(r.subtotal).toFixed(2)}`,
    ]);

    rows.push([
      {
        content: "Mano de Obra / Servicio:",
        colSpan: 3,
        styles: { halign: "right", fontStyle: "bold" },
      } as unknown as string,
      {
        content: `${moneda}${Number(orden.costo_mano_obra ?? 0).toFixed(2)}`,
        styles: { halign: "right", fontStyle: "bold" },
      } as unknown as string,
    ]);

    rows.push([
      {
        content: "TOTAL A PAGAR:",
        colSpan: 3,
        styles: {
          halign: "right",
          fontStyle: "bold",
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
        },
      } as unknown as string,
      {
        content: `${moneda}${Number(orden.total ?? 0).toFixed(2)}`,
        styles: {
          halign: "right",
          fontStyle: "bold",
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
        },
      } as unknown as string,
    ]);

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: [["Descripción", "Cant.", "P. Unit", "Subtotal"]],
      body: rows,
      theme: "grid",
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        fontSize: 8.5,
      },
      styles: {
        fontSize: 9,
        cellPadding: 2.5,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
      },
      columnStyles: {
        0: { halign: "left" },
        1: { halign: "center", cellWidth: 18 },
        2: { halign: "right", cellWidth: 28 },
        3: { halign: "right", cellWidth: 30 },
      },
    });

    const tableEndY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY ?? currentY + 30;
    let footerY = tableEndY + 8;

    // Términos y condiciones
    if (sistema.terminos_orden) {
      const termLines = doc.splitTextToSize(
        `Términos y Condiciones: ${sistema.terminos_orden}`,
        contentWidth - 6
      );
      const termH = 6 + termLines.length * 4;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, footerY, contentWidth, termH, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(termLines, margin + 3, footerY + 5);
      footerY += termH + 16;
    } else {
      footerY += 16;
    }

    // Firmas
    const signY = Math.min(footerY + 8, 272);
    const signW = (contentWidth - 24) / 2;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.line(margin, signY, margin + signW, signY);
    doc.line(pageWidth - margin - signW, signY, pageWidth - margin, signY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text("Firma del Cliente", margin + signW / 2, signY + 5, {
      align: "center",
    });
    doc.text(
      "Firma / Sello del Taller",
      pageWidth - margin - signW / 2,
      signY + 5,
      { align: "center" }
    );

    const pdfBuffer = doc.output("arraybuffer");

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${ticket}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/ordenes/pdf error:", err);
    return NextResponse.json(
      { error: "Error al generar el PDF de la orden." },
      { status: 500 }
    );
  }
}
