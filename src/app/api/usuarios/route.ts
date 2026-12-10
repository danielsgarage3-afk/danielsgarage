import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim();
    const email = String(body.email ?? "").trim();
    const password = String(body.password ?? "");
    const rol = String(body.rol ?? "tecnico");

    if (!nombre || !email || !password) {
      return NextResponse.json(
        { error: "Completa los campos obligatorios." },
        { status: 400 }
      );
    }

    const exists = await prisma.usuario.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json(
        { error: "El correo electrónico ya está registrado." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.usuario.create({
      data: {
        nombre,
        email,
        password: hashedPassword,
        rol,
        estado: 1,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al crear usuario." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const nombre = String(body.nombre ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const rol = String(body.rol ?? "tecnico");

    if (!id || !nombre || !email) {
      return NextResponse.json(
        { error: "Datos incompletos." },
        { status: 400 }
      );
    }

    const data: {
      nombre: string;
      email: string;
      rol: string;
      password?: string;
      token_version: { increment: number };
    } = { nombre, email, rol, token_version: { increment: 1 } };

    if (password.trim() !== "") {
      data.password = await bcrypt.hash(password, 12);
    }

    await prisma.usuario.update({
      where: { id },
      data,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Error al actualizar usuario." },
      { status: 500 }
    );
  }
}
