import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import {
  isValidEmailFormat,
  normalizeEmail,
  validateStrongPassword,
} from "@/lib/setup";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const nombreSistema = String(body.nombreSistema ?? "").trim();
    const nombre = String(body.nombre ?? "").trim();
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");

    if (!nombre || !email || !password || !confirmPassword) {
      return NextResponse.json(
        { error: "Completa todos los campos obligatorios." },
        { status: 400 }
      );
    }

    if (nombre.length < 2 || nombre.length > 100) {
      return NextResponse.json(
        { error: "El nombre del administrador debe tener entre 2 y 100 caracteres." },
        { status: 400 }
      );
    }

    if (!isValidEmailFormat(email)) {
      return NextResponse.json(
        { error: "Ingresa un correo electrónico válido." },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Las contraseñas no coinciden." },
        { status: 400 }
      );
    }

    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.valid) {
      return NextResponse.json(
        { error: pwCheck.error || "La contraseña no cumple con los requisitos de seguridad." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const createdAdmin = await prisma.$transaction(
      async (tx) => {
        const adminCount = await tx.usuario.count({
          where: { rol: "admin", estado: 1 },
        });

        if (adminCount > 0) {
          throw new Error("SETUP_ALREADY_COMPLETED");
        }

        const existingEmail = await tx.usuario.findUnique({
          where: { email },
        });
        if (existingEmail) {
          throw new Error("EMAIL_ALREADY_EXISTS");
        }

        const admin = await tx.usuario.create({
          data: {
            nombre,
            email,
            password: hashedPassword,
            rol: "admin",
            estado: 1,
            token_version: 1,
          },
        });

        const existingConfig = await tx.configuracion.findFirst({
          orderBy: { id: "asc" },
        });

        if (existingConfig) {
          if (nombreSistema) {
            await tx.configuracion.update({
              where: { id: existingConfig.id },
              data: {
                nombre_sistema: nombreSistema,
                updated_at: new Date(),
              },
            });
          }
        } else {
          await tx.configuracion.create({
            data: {
              nombre_sistema: nombreSistema || "Taller Pro",
              moneda: "USD",
              simbolo_moneda: "$",
              impuesto: 15.0,
              mensaje_ticket: "¡Gracias por su preferencia!",
            },
          });
        }

        return admin;
      },
      { isolationLevel: "Serializable" }
    );

    const token = await signSessionToken(
      {
        id: createdAdmin.id,
        nombre: createdAdmin.nombre,
        email: createdAdmin.email,
        rol: "admin",
        tokenVersion: createdAdmin.token_version,
      },
      true
    );

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "SETUP_ALREADY_COMPLETED") {
      return NextResponse.json(
        { error: "El sistema ya fue configurado. Inicia sesión con tu cuenta de administrador." },
        { status: 403 }
      );
    }
    if (msg === "EMAIL_ALREADY_EXISTS") {
      return NextResponse.json(
        { error: "Ese correo electrónico ya está registrado." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al completar la instalación inicial." },
      { status: 500 }
    );
  }
}
