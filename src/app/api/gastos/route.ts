import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const descripcion = String(body.descripcion ?? "").trim();
    const categoria = String(body.categoria ?? "General").trim();
    const monto = Number(body.monto ?? 0);

    if (!descripcion || monto <= 0) {
      return NextResponse.json(
        { error: "Descripción y monto mayor a 0 son obligatorios." },
        { status: 400 }
      );
    }

    await prisma.gasto.create({
      data: {
        descripcion,
        categoria,
        monto,
        usuario_id: user.id,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al registrar gasto." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    await prisma.gasto.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al eliminar gasto." },
      { status: 500 }
    );
  }
}
