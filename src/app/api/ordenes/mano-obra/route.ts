import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { isFinalOrdenEstado } from "@/lib/ordenEstados";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const ordenId = Number(body.orden_id);
    const costoManoObra = Math.max(0, Number(body.costo_mano_obra ?? 0));

    await prisma.$transaction(async (tx) => {
      const ordenActual = await tx.ordenServicio.findUnique({ where: { id: ordenId } });
      if (!ordenActual) throw new Error("NOT_FOUND");
      if (isFinalOrdenEstado(ordenActual.estado)) throw new Error("FINAL_STATE");

      const repSum = await tx.ordenRepuesto.aggregate({
        where: { orden_id: ordenId },
        _sum: { subtotal: true },
      });

      const totalRepuestos = Number(repSum._sum.subtotal ?? 0);
      const total = totalRepuestos + costoManoObra;

      await tx.ordenServicio.update({
        where: { id: ordenId },
        data: { costo_mano_obra: costoManoObra, total },
      });
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al actualizar mano de obra." },
      { status: 500 }
    );
  }
}
