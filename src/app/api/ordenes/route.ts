import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const clienteId = Number(body.cliente_id);
    const vehiculoIdInput = body.vehiculo_id ? Number(body.vehiculo_id) : null;
    const placa = String(body.placa ?? body.equipo_serie ?? "")
      .trim()
      .toUpperCase();
    const equipoTipo = String(body.equipo_tipo ?? "Automóvil / Sedán").trim();
    const equipoMarca = String(body.equipo_marca ?? "").trim();
    const equipoModelo = String(body.equipo_modelo ?? "").trim();
    const anio = body.anio ? Number(body.anio) : null;
    const color = String(body.color ?? "").trim();
    const vinChasis = String(body.vin_chasis ?? "").trim().toUpperCase();
    const kilometraje = body.kilometraje ? Number(body.kilometraje) : null;
    const nivelCombustible = String(body.nivel_combustible ?? "1/2").trim();
    const fallaReportada = String(body.falla_reportada ?? "").trim();
    const fechaPromesa = body.fecha_promesa ? new Date(body.fecha_promesa) : null;

    if (!clienteId || !fallaReportada) {
      return NextResponse.json(
        { error: "Cliente y falla reportada son obligatorios." },
        { status: 400 }
      );
    }

    if (!vehiculoIdInput && (!placa || !equipoMarca)) {
      return NextResponse.json(
        { error: "Selecciona un vehículo o ingresa placa y marca." },
        { status: 400 }
      );
    }

    const orden = await prisma.$transaction(async (tx) => {
      let vehiculo = vehiculoIdInput
        ? await tx.vehiculo.findUnique({ where: { id: vehiculoIdInput } })
        : await tx.vehiculo.findUnique({ where: { placa } });

      if (!vehiculo) {
        vehiculo = await tx.vehiculo.create({
          data: {
            cliente_id: clienteId,
            placa,
            tipo: equipoTipo,
            marca: equipoMarca,
            modelo: equipoModelo || null,
            anio,
            color: color || null,
            vin_chasis: vinChasis || null,
          },
        });
      }

      const created = await tx.ordenServicio.create({
        data: {
          cliente_id: clienteId,
          vehiculo_id: vehiculo.id,
          usuario_id: user.id,
          equipo_tipo: vehiculo.tipo || equipoTipo,
          equipo_marca: vehiculo.marca || equipoMarca,
          equipo_modelo: vehiculo.modelo || equipoModelo || null,
          equipo_serie: vehiculo.placa,
          kilometraje,
          nivel_combustible: nivelCombustible || null,
          falla_reportada: fallaReportada,
          fecha_promesa: fechaPromesa,
          estado: "pendiente",
        },
      });

      return created;
    });

    return NextResponse.json({ ok: true, id: orden.id });
  } catch {
    return NextResponse.json(
      { error: "Error al crear la orden de servicio." },
      { status: 500 }
    );
  }
}
