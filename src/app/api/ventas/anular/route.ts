import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json(
      { error: "Solo el administrador puede anular ventas." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const motivo = String(body.motivo ?? "").trim().slice(0, 200);

    if (!id || id <= 0) {
      return NextResponse.json({ error: "ID de venta inválido." }, { status: 400 });
    }

    if (motivo.length < 3) {
      return NextResponse.json(
        { error: "Ingresa un motivo de anulación (mínimo 3 caracteres)." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const venta = await tx.venta.findUnique({
        where: { id },
        include: { detalles: true },
      });

      if (!venta) {
        throw new Error("NOT_FOUND");
      }

      if (venta.estado === "anulada") {
        throw new Error("ALREADY_ANNULLED");
      }

      const ticketTag = `#${String(venta.id).padStart(6, "0")}`;

      for (const det of venta.detalles) {
        const prod = await tx.producto.findUnique({
          where: { id: det.producto_id },
          select: { id: true, stock: true },
        });
        if (!prod) continue;

        const stockAnterior = prod.stock ?? 0;
        const stockActual = stockAnterior + det.cantidad;

        await tx.producto.update({
          where: { id: prod.id },
          data: { stock: stockActual },
        });

        await tx.kardex.create({
          data: {
            producto_id: prod.id,
            usuario_id: user.id,
            tipo: "entrada",
            cantidad: det.cantidad,
            stock_anterior: stockAnterior,
            stock_actual: stockActual,
            motivo: `Anulación Venta Ticket ${ticketTag}: ${motivo}`,
          },
        });
      }

      await tx.venta.update({
        where: { id: venta.id },
        data: {
          estado: "anulada",
          motivo_anulacion: motivo,
          anulada_at: new Date(),
          anulada_por: user.id,
        },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") {
      return NextResponse.json({ error: "Venta no encontrada." }, { status: 404 });
    }
    if (msg === "ALREADY_ANNULLED") {
      return NextResponse.json(
        { error: "Esta venta ya fue anulada anteriormente." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al anular la venta y devolver el stock." },
      { status: 500 }
    );
  }
}
