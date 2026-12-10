import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const nuevoEstado = Number(body.nuevo_estado);

    if (id === user.id) {
      return NextResponse.json(
        { error: "No puedes desactivar tu propia cuenta activa." },
        { status: 400 }
      );
    }

    await prisma.usuario.update({
      where: { id },
      data: {
        estado: nuevoEstado,
        token_version: { increment: 1 },
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al cambiar el estado." },
      { status: 500 }
    );
  }
}
