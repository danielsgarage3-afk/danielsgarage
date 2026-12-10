import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import VehiculosClient, { type VehiculoRow } from "./VehiculosClient";

export const dynamic = "force-dynamic";

export default async function VehiculosPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const [rawVehiculos, rawClientes] = await Promise.all([
    prisma.vehiculo.findMany({
      include: {
        cliente: { select: { id: true, nombre: true } },
        ordenes: {
          orderBy: { fecha_recepcion: "desc" },
          select: {
            id: true,
            fecha_recepcion: true,
            estado: true,
            kilometraje: true,
            falla_reportada: true,
            total: true,
          },
        },
      },
      orderBy: { id: "desc" },
    }),
    prisma.cliente.findMany({
      where: { estado: 1 },
      orderBy: { nombre: "asc" },
    }),
  ]);

  const vehiculos: VehiculoRow[] = rawVehiculos.map((v) => ({
    id: v.id,
    cliente_id: v.cliente_id,
    cliente_nombre: v.cliente.nombre,
    placa: v.placa,
    tipo: v.tipo || "Automóvil / Sedán",
    marca: v.marca,
    modelo: v.modelo || "",
    anio: v.anio,
    color: v.color || "",
    vin_chasis: v.vin_chasis || "",
    ordenes_count: v.ordenes.length,
    ordenes: v.ordenes.map((o) => ({
      id: o.id,
      fecha_recepcion: (o.fecha_recepcion ?? new Date()).toISOString(),
      estado: o.estado,
      kilometraje: o.kilometraje,
      falla_reportada: o.falla_reportada || "",
      total: Number(o.total ?? 0),
    })),
  }));

  const clientes = rawClientes.map((c) => ({
    value: c.id,
    label: `${c.nombre}${c.telefono ? ` — Tel: ${c.telefono}` : ""}`,
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <VehiculosClient
        vehiculos={vehiculos}
        clientes={clientes}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
