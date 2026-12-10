import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const placa = searchParams.get("placa")?.trim().toUpperCase();
  const clienteId = searchParams.get("cliente_id");

  if (placa) {
    const vehiculo = await prisma.vehiculo.findUnique({
      where: { placa },
      include: { cliente: { select: { id: true, nombre: true, telefono: true } } },
    });
    return NextResponse.json({ vehiculo });
  }

  if (clienteId) {
    const vehiculos = await prisma.vehiculo.findMany({
      where: { cliente_id: Number(clienteId) },
      orderBy: { id: "desc" },
    });
    return NextResponse.json({ vehiculos });
  }

  const vehiculos = await prisma.vehiculo.findMany({
    include: {
      cliente: { select: { id: true, nombre: true, telefono: true } },
      _count: { select: { ordenes: true } },
    },
    orderBy: { id: "desc" },
  });

  return NextResponse.json({ vehiculos });
}

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const clienteId = Number(body.cliente_id);
    const placa = String(body.placa ?? "").trim().toUpperCase();
    const tipo = String(body.tipo ?? "Automóvil / Sedán").trim();
    const marca = String(body.marca ?? "").trim();
    const modelo = String(body.modelo ?? "").trim();
    const anio = body.anio ? Number(body.anio) : null;
    const color = String(body.color ?? "").trim();
    const vinChasis = String(body.vin_chasis ?? "").trim().toUpperCase();

    if (!clienteId || !placa || !marca) {
      return NextResponse.json(
        { error: "Cliente, placa y marca son obligatorios." },
        { status: 400 }
      );
    }

    const exists = await prisma.vehiculo.findUnique({ where: { placa } });
    if (exists) {
      return NextResponse.json(
        { error: `Ya existe un vehículo registrado con la placa ${placa}.` },
        { status: 400 }
      );
    }

    const vehiculo = await prisma.vehiculo.create({
      data: {
        cliente_id: clienteId,
        placa,
        tipo,
        marca,
        modelo: modelo || null,
        anio,
        color: color || null,
        vin_chasis: vinChasis || null,
      },
    });

    return NextResponse.json({ ok: true, vehiculo });
  } catch {
    return NextResponse.json(
      { error: "Error al registrar vehículo." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const clienteId = Number(body.cliente_id);
    const placa = String(body.placa ?? "").trim().toUpperCase();
    const tipo = String(body.tipo ?? "Automóvil / Sedán").trim();
    const marca = String(body.marca ?? "").trim();
    const modelo = String(body.modelo ?? "").trim();
    const anio = body.anio ? Number(body.anio) : null;
    const color = String(body.color ?? "").trim();
    const vinChasis = String(body.vin_chasis ?? "").trim().toUpperCase();

    if (!id || !clienteId || !placa || !marca) {
      return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
    }

    const vehiculo = await prisma.vehiculo.update({
      where: { id },
      data: {
        cliente_id: clienteId,
        placa,
        tipo,
        marca,
        modelo: modelo || null,
        anio,
        color: color || null,
        vin_chasis: vinChasis || null,
      },
    });

    return NextResponse.json({ ok: true, vehiculo });
  } catch {
    return NextResponse.json(
      { error: "Error al actualizar vehículo (verifica que la placa no esté duplicada)." },
      { status: 500 }
    );
  }
}
