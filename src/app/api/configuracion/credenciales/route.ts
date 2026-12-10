import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  isValidEmailFormat,
  normalizeEmail,
  validateStrongPassword,
} from "@/lib/setup";

export async function PUT(request: NextRequest) {
  const sessionUser = await getVerifiedSessionUser();
  if (!sessionUser || sessionUser.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const nombre = String(body.nombre ?? sessionUser.nombre).trim();
    const email = normalizeEmail(body.email);
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Debes ingresar tu contraseña actual para confirmar los cambios." },
        { status: 400 }
      );
    }

    if (!nombre || nombre.length < 2 || nombre.length > 100) {
      return NextResponse.json(
        { error: "El nombre del administrador debe tener entre 2 y 100 caracteres." },
        { status: 400 }
      );
    }

    if (!email || !isValidEmailFormat(email)) {
      return NextResponse.json(
        { error: "Ingresa un correo electrónico válido." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.usuario.findUnique({
      where: { id: sessionUser.id },
    });

    if (!dbUser || dbUser.estado === 0 || dbUser.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const normalizedHash = dbUser.password.startsWith("$2y$")
      ? "$2a$" + dbUser.password.slice(4)
      : dbUser.password;
    const isCurrentValid = dbUser.password.startsWith("$2")
      ? await bcrypt.compare(currentPassword, normalizedHash)
      : currentPassword === dbUser.password;

    if (!isCurrentValid) {
      return NextResponse.json(
        { error: "La contraseña actual es incorrecta." },
        { status: 401 }
      );
    }

    if (email !== dbUser.email.toLowerCase()) {
      const duplicate = await prisma.usuario.findUnique({
        where: { email },
      });
      if (duplicate && duplicate.id !== dbUser.id) {
        return NextResponse.json(
          { error: "Ese correo electrónico ya está en uso por otro usuario." },
          { status: 400 }
        );
      }
    }

    let nextPasswordHash: string | undefined;
    if (newPassword.length > 0 || confirmPassword.length > 0) {
      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "La nueva contraseña y su confirmación no coinciden." },
          { status: 400 }
        );
      }

      const pwCheck = validateStrongPassword(newPassword);
      if (!pwCheck.valid) {
        return NextResponse.json(
          { error: pwCheck.error || "La nueva contraseña no es lo suficientemente segura." },
          { status: 400 }
        );
      }

      const sameAsOld = dbUser.password.startsWith("$2")
        ? await bcrypt.compare(newPassword, normalizedHash)
        : newPassword === dbUser.password;
      if (sameAsOld) {
        return NextResponse.json(
          { error: "La nueva contraseña debe ser diferente a la contraseña actual." },
          { status: 400 }
        );
      }

      nextPasswordHash = await bcrypt.hash(newPassword, 12);
    }

    const updated = await prisma.usuario.update({
      where: { id: dbUser.id },
      data: {
        nombre,
        email,
        ...(nextPasswordHash ? { password: nextPasswordHash } : {}),
        token_version: { increment: 1 },
      },
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
        token_version: true,
      },
    });

    const newToken = await signSessionToken(
      {
        id: updated.id,
        nombre: updated.nombre,
        email: updated.email,
        rol: "admin",
        tokenVersion: updated.token_version,
      },
      true
    );

    const response = NextResponse.json({
      ok: true,
      nombre: updated.nombre,
      email: updated.email,
    });
    response.cookies.set(SESSION_COOKIE_NAME, newToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Error al actualizar las credenciales del administrador." },
      { status: 500 }
    );
  }
}
