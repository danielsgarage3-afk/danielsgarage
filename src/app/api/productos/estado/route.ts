import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const nuevoEstado = Number(body.nuevo_estado);

    await prisma.producto.update({
      where: { id },
      data: { estado: nuevoEstado },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al cambiar estado del producto." },
      { status: 500 }
    );
  }
}
