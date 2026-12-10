import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { normalizeEmail } from "@/lib/setup";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientKey(request: NextRequest, email: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "local";
  return `${ip}:${email}`;
}

function isRateLimited(key: string): boolean {
  const entry = failedAttempts.get(key);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + LOCK_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? "");
    const remember = Boolean(body.remember ?? true);

    if (!email || !password) {
      return NextResponse.json(
        { error: "Por favor completa todos los campos." },
        { status: 400 }
      );
    }

    const rateKey = getClientKey(request, email);
    if (isRateLimited(rateKey)) {
      return NextResponse.json(
        {
          error:
            "Demasiados intentos fallidos. Espera 15 minutos antes de volver a intentarlo.",
        },
        { status: 429 }
      );
    }

    const usuario = await prisma.usuario.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });

    if (!usuario || usuario.estado === 0) {
      recordFailedAttempt(rateKey);
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    let valid = false;
    const storedHash = usuario.password;

    if (storedHash.startsWith("$2")) {
      const normalizedHash = storedHash.startsWith("$2y$")
        ? "$2a$" + storedHash.slice(4)
        : storedHash;
      valid = await bcrypt.compare(password, normalizedHash);
    } else if (password === storedHash) {
      const newHash = await bcrypt.hash(password, 12);
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: { password: newHash },
      });
      valid = true;
    }

    if (!valid) {
      recordFailedAttempt(rateKey);
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    failedAttempts.delete(rateKey);

    const rol = (usuario.rol as "admin" | "tecnico" | "vendedor") || "tecnico";
    const token = await signSessionToken(
      {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol,
        tokenVersion: usuario.token_version,
      },
      remember
    );

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Error al procesar el inicio de sesión." },
      { status: 500 }
    );
  }
}
