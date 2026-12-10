import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { canTransitionOrden, isFinalOrdenEstado } from "@/lib/ordenEstados";

export async function PATCH(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const nuevoEstado = String(body.nuevo_estado ?? "").trim();

    if (!id || !nuevoEstado) {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenServicio.findUnique({
        where: { id },
        include: { repuestos: { include: { producto: true } } },
      });
      if (!orden) throw new Error("NOT_FOUND");
      if (isFinalOrdenEstado(orden.estado)) throw new Error("FINAL_STATE");
      if (!canTransitionOrden(orden.estado, nuevoEstado)) {
        throw new Error("INVALID_TRANSITION");
      }

      if (nuevoEstado === "cancelado") {
        const ticketTag = `ORD-${String(id).padStart(4, "0")}`;

        for (const rep of orden.repuestos) {
          const stockAnterior = rep.producto.stock ?? 0;
          const stockActual = stockAnterior + rep.cantidad;

          await tx.producto.update({
            where: { id: rep.producto_id },
            data: { stock: stockActual },
          });

          await tx.kardex.create({
            data: {
              producto_id: rep.producto_id,
              usuario_id: user.id,
              tipo: "entrada",
              cantidad: rep.cantidad,
              stock_anterior: stockAnterior,
              stock_actual: stockActual,
              motivo: `Devolución por anulación de Orden ${ticketTag}`,
            },
          });
        }

        if (orden.repuestos.length > 0) {
          await tx.ordenRepuesto.deleteMany({ where: { orden_id: id } });
        }

        await tx.ordenServicio.update({
          where: { id },
          data: {
            estado: "cancelado",
            costo_mano_obra: 0,
            total: 0,
          },
        });
        return;
      }

      await tx.ordenServicio.update({
        where: { id },
        data: { estado: nuevoEstado },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "FINAL_STATE") {
      return NextResponse.json(
        { error: "Esta orden ya está cerrada (Entregada o Anulada) y no puede cambiar de estado." },
        { status: 400 }
      );
    }
    if (msg === "INVALID_TRANSITION") {
      return NextResponse.json(
        { error: "Transición de estado no permitida." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al actualizar el estado." },
      { status: 500 }
    );
  }
}
