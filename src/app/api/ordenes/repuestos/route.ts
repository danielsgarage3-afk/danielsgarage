import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma, withDbRetry } from "@/lib/prisma";
import { isFinalOrdenEstado } from "@/lib/ordenEstados";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const ordenId = Number(body.orden_id);
    const productoId = Number(body.producto_id);
    const cantidad = Math.max(1, Math.floor(Number(body.cantidad ?? 1)));

    const result = await withDbRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const ordenCheck = await tx.ordenServicio.findUnique({ where: { id: ordenId } });
          if (!ordenCheck) throw new Error("NOT_FOUND");
          if (isFinalOrdenEstado(ordenCheck.estado)) throw new Error("FINAL_STATE");

          const producto = await tx.producto.findUnique({ where: { id: productoId } });
          if (!producto) throw new Error("NOT_FOUND");
          const stockAnterior = producto.stock ?? 0;
          if (stockAnterior < cantidad) throw new Error("INSUFFICIENT_STOCK");

          const precio = Number(producto.precio_venta ?? 0);
          const existente = await tx.ordenRepuesto.findFirst({
            where: { orden_id: ordenId, producto_id: productoId },
          });

          if (existente) {
            const nuevaCantidad = existente.cantidad + cantidad;
            const nuevoSubtotal = Number(existente.precio_unitario) * nuevaCantidad;
            await tx.ordenRepuesto.update({
              where: { id: existente.id },
              data: {
                cantidad: nuevaCantidad,
                subtotal: nuevoSubtotal,
              },
            });
          } else {
            await tx.ordenRepuesto.create({
              data: {
                orden_id: ordenId,
                producto_id: productoId,
                cantidad,
                precio_unitario: precio,
                subtotal: precio * cantidad,
              },
            });
          }

          const stockActual = stockAnterior - cantidad;
          const [, , repuestosDb] = await Promise.all([
            tx.producto.update({
              where: { id: productoId },
              data: { stock: stockActual },
            }),
            tx.kardex.create({
              data: {
                producto_id: productoId,
                usuario_id: user.id,
                tipo: "salida",
                cantidad,
                stock_anterior: stockAnterior,
                stock_actual: stockActual,
                motivo: `Uso en Orden ORD-${String(ordenId).padStart(4, "0")}`,
              },
            }),
            tx.ordenRepuesto.findMany({
              where: { orden_id: ordenId },
              include: { producto: { select: { nombre: true } } },
              orderBy: { id: "asc" },
            }),
          ]);

          const repuestosSubtotal = repuestosDb.reduce(
            (acc, r) => acc + Number(r.subtotal),
            0
          );
          const manoObra = Number(ordenCheck.costo_mano_obra ?? 0);
          const total = repuestosSubtotal + manoObra;

          await tx.ordenServicio.update({
            where: { id: ordenId },
            data: { total },
          });

          return {
            repuestos: repuestosDb.map((r) => ({
              id: r.id,
              producto_nombre: r.producto.nombre,
              cantidad: r.cantidad,
              precio_unitario: Number(r.precio_unitario),
              subtotal: Number(r.subtotal),
            })),
            total,
            producto_id: productoId,
            stock_actual: stockActual,
          };
        },
        { maxWait: 10000, timeout: 15000 }
      )
    );

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Error POST /api/ordenes/repuestos:", err);
    const msg = err instanceof Error ? err.message : "";
    if (msg === "FINAL_STATE") {
      return NextResponse.json(
        { error: "No se pueden agregar repuestos a una orden cerrada." },
        { status: 400 }
      );
    }
    if (msg === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: "Stock insuficiente para este repuesto." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al agregar repuesto." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const detalleId = Number(body.detalle_id);

    const result = await withDbRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const item = await tx.ordenRepuesto.findUnique({
            where: { id: detalleId },
            include: { producto: true, orden: true },
          });
          if (!item) throw new Error("NOT_FOUND");
          if (isFinalOrdenEstado(item.orden.estado)) throw new Error("FINAL_STATE");

          await tx.ordenRepuesto.delete({ where: { id: detalleId } });

          const stockAnterior = item.producto.stock ?? 0;
          const stockActual = stockAnterior + item.cantidad;

          const [, , repuestosDb] = await Promise.all([
            tx.producto.update({
              where: { id: item.producto_id },
              data: { stock: stockActual },
            }),
            tx.kardex.create({
              data: {
                producto_id: item.producto_id,
                usuario_id: user.id,
                tipo: "entrada",
                cantidad: item.cantidad,
                stock_anterior: stockAnterior,
                stock_actual: stockActual,
                motivo: `Devolución de Orden ORD-${String(item.orden_id).padStart(4, "0")}`,
              },
            }),
            tx.ordenRepuesto.findMany({
              where: { orden_id: item.orden_id },
              include: { producto: { select: { nombre: true } } },
              orderBy: { id: "asc" },
            }),
          ]);

          const repuestosSubtotal = repuestosDb.reduce(
            (acc, r) => acc + Number(r.subtotal),
            0
          );
          const manoObra = Number(item.orden.costo_mano_obra ?? 0);
          const total = repuestosSubtotal + manoObra;

          await tx.ordenServicio.update({
            where: { id: item.orden_id },
            data: { total },
          });

          return {
            repuestos: repuestosDb.map((r) => ({
              id: r.id,
              producto_nombre: r.producto.nombre,
              cantidad: r.cantidad,
              precio_unitario: Number(r.precio_unitario),
              subtotal: Number(r.subtotal),
            })),
            total,
            producto_id: item.producto_id,
            stock_actual: stockActual,
          };
        },
        { maxWait: 10000, timeout: 15000 }
      )
    );

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("DELETE /api/ordenes/repuestos error:", err);
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Repuesto no encontrado." },
        { status: 404 }
      );
    }
    if (err instanceof Error && err.message === "FINAL_STATE") {
      return NextResponse.json(
        { error: "No se pueden eliminar repuestos en una orden finalizada o anulada." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al eliminar repuesto." },
      { status: 500 }
    );
  }
}
