import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma, withDbRetry } from "@/lib/prisma";

const PREFIX_BY_CATEGORY: Record<string, string> = {
  repuesto: "REP",
  frenos: "FRE",
  fluidos: "FLU",
  filtros: "FIL",
  electrico: "ELE",
  accesorio: "ACC",
  servicio: "SER",
};

export async function GET(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const categoria =
    request.nextUrl.searchParams.get("categoria")?.trim().toLowerCase() ||
    "repuesto";
  const prefix = PREFIX_BY_CATEGORY[categoria] || "PRD";

  try {
    const productos = await withDbRetry(() =>
      prisma.producto.findMany({
        select: { codigo: true },
      })
    );

    const existingUpper = new Set(
      productos
        .map((p) => (p.codigo ?? "").trim().toUpperCase())
        .filter(Boolean)
    );

    let maxNum = 0;
    const regex = new RegExp(`^${prefix}-(\\d+)$`, "i");
    for (const code of existingUpper) {
      const match = code.match(regex);
      if (match) {
        const num = Number(match[1]);
        if (!Number.isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }

    let nextNum = maxNum + 1;
    let candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    while (existingUpper.has(candidate)) {
      nextNum += 1;
      candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    }

    return NextResponse.json({ codigo: candidate });
  } catch (err) {
    console.error("GET /api/productos/codigo error:", err);
    return NextResponse.json(
      { error: "No se pudo generar el código automático." },
      { status: 500 }
    );
  }
}
