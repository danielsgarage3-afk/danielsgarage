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
    const diagnostico = String(body.diagnostico ?? "");

    await prisma.$transaction(async (tx) => {
      const orden = await tx.ordenServicio.findUnique({ where: { id: ordenId } });
      if (!orden) throw new Error("NOT_FOUND");
      if (isFinalOrdenEstado(orden.estado)) throw new Error("FINAL_STATE");

      await tx.ordenServicio.update({
        where: { id: ordenId },
        data: { observaciones_tecnicas: diagnostico },
      });
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al guardar el diagnóstico." },
      { status: 500 }
    );
  }
}
