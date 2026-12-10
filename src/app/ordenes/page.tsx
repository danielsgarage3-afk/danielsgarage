import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import OrdenesClient, {
  type OrdenRow,
  type VehiculoOption,
} from "./OrdenesClient";

export const dynamic = "force-dynamic";

export default async function OrdenesPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const [rawOrdenes, rawClientes, rawVehiculos] = await Promise.all([
    prisma.ordenServicio.findMany({
      include: {
        cliente: { select: { nombre: true, telefono: true } },
        vehiculo: { select: { placa: true, tipo: true, marca: true, modelo: true } },
      },
      orderBy: { fecha_recepcion: "desc" },
    }),
    prisma.cliente.findMany({
      where: { estado: 1 },
      orderBy: { nombre: "asc" },
    }),
    prisma.vehiculo.findMany({
      orderBy: { id: "desc" },
    }),
  ]);

  const ordenes: OrdenRow[] = rawOrdenes.map((o) => ({
    id: o.id,
    cliente_nombre: o.cliente.nombre,
    cliente_telefono: o.cliente.telefono || "",
    placa: o.vehiculo?.placa || o.equipo_serie || "S/P",
    equipo_tipo: o.vehiculo?.tipo || o.equipo_tipo || "Auto",
    equipo_marca: o.vehiculo?.marca || o.equipo_marca || "",
    equipo_modelo: o.vehiculo?.modelo || o.equipo_modelo || "",
    falla_reportada: o.falla_reportada || "",
    fecha_recepcion: (o.fecha_recepcion ?? new Date()).toISOString(),
    estado: o.estado,
    total: Number(o.total ?? 0),
  }));

  const clientes = rawClientes.map((c) => ({
    value: c.id,
    label: `${c.nombre} — Tel: ${c.telefono || "S/N"}`,
  }));

  const vehiculos: VehiculoOption[] = rawVehiculos.map((v) => ({
    id: v.id,
    cliente_id: v.cliente_id,
    placa: v.placa,
    tipo: v.tipo || "Automóvil / Sedán",
    marca: v.marca,
    modelo: v.modelo || "",
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <OrdenesClient
        ordenes={ordenes}
        clientes={clientes}
        vehiculos={vehiculos}
        nombreSistema={sistema.nombre_sistema}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
