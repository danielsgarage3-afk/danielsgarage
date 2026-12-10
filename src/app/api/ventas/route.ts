import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

interface CartItemInput {
  producto_id: number;
  cantidad: number;
}

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const clienteId = body.cliente_id ? Number(body.cliente_id) : null;
    const items = (body.items ?? []) as CartItemInput[];

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "El carrito está vacío." },
        { status: 400 }
      );
    }

    const venta = await prisma.$transaction(async (tx) => {
      let totalVenta = 0;
      const prepared: {
        producto_id: number;
        cantidad: number;
        precio_unitario: number;
        subtotal: number;
        stock_anterior: number;
        stock_actual: number;
      }[] = [];

      for (const item of items) {
        const cant = Math.max(1, Math.floor(Number(item.cantidad)));
        const prod = await tx.producto.findUnique({
          where: { id: Number(item.producto_id) },
        });
        if (!prod) throw new Error("PRODUCT_NOT_FOUND");
        const stockAnterior = prod.stock ?? 0;
        if (stockAnterior < cant) {
          throw new Error(`STOCK_${prod.nombre}`);
        }
        const precio = Number(prod.precio_venta ?? 0);
        const subtotal = precio * cant;
        totalVenta += subtotal;

        prepared.push({
          producto_id: prod.id,
          cantidad: cant,
          precio_unitario: precio,
          subtotal,
          stock_anterior: stockAnterior,
          stock_actual: stockAnterior - cant,
        });
      }

      const createdVenta = await tx.venta.create({
        data: {
          cliente_id: clienteId,
          usuario_id: user.id,
          total: totalVenta,
        },
      });

      const ticketTag = `#${String(createdVenta.id).padStart(6, "0")}`;

      for (const p of prepared) {
        await tx.detalleVenta.create({
          data: {
            venta_id: createdVenta.id,
            producto_id: p.producto_id,
            cantidad: p.cantidad,
            precio_unitario: p.precio_unitario,
            subtotal: p.subtotal,
          },
        });

        await tx.producto.update({
          where: { id: p.producto_id },
          data: { stock: p.stock_actual },
        });

        await tx.kardex.create({
          data: {
            producto_id: p.producto_id,
            usuario_id: user.id,
            tipo: "salida",
            cantidad: p.cantidad,
            stock_anterior: p.stock_anterior,
            stock_actual: p.stock_actual,
            motivo: `Venta POS Ticket ${ticketTag}`,
          },
        });
      }

      return createdVenta;
    });

    return NextResponse.json({ ok: true, id: venta.id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.startsWith("STOCK_")) {
      return NextResponse.json(
        { error: `Stock insuficiente para: ${msg.slice(6)}` },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al registrar la venta." },
      { status: 500 }
    );
  }
}
