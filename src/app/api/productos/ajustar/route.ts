import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const tipo = body.tipo === "salida" ? "salida" : "entrada";
    const cantidad = Math.floor(Number(body.cantidad));
    const motivo = String(body.motivo ?? "").trim();

    if (!id || cantidad <= 0 || !motivo) {
      return NextResponse.json(
        { error: "Cantidad inválida o motivo vacío." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const prod = await tx.producto.findUnique({ where: { id } });
      if (!prod) throw new Error("NOT_FOUND");

      const stockAnterior = prod.stock ?? 0;
      const stockActual =
        tipo === "entrada" ? stockAnterior + cantidad : stockAnterior - cantidad;

      if (stockActual < 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      await tx.producto.update({
        where: { id },
        data: { stock: stockActual },
      });

      await tx.kardex.create({
        data: {
          producto_id: id,
          usuario_id: user.id,
          tipo,
          cantidad,
          stock_anterior: stockAnterior,
          stock_actual: stockActual,
          motivo,
        },
      });

      return stockActual;
    });

    return NextResponse.json({ ok: true, stock: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        { error: "Stock insuficiente para realizar la salida." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al ajustar el stock." },
      { status: 500 }
    );
  }
}
