import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import OrdenDetalleClient from "./OrdenDetalleClient";

export const dynamic = "force-dynamic";

export default async function OrdenDetallePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const id = Number(params.id);
  if (!id) redirect("/ordenes");

  const orden = await prisma.ordenServicio.findUnique({
    where: { id },
    include: {
      cliente: true,
      vehiculo: true,
      repuestos: {
        include: { producto: { select: { nombre: true } } },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!orden) redirect("/ordenes");

  const [sistema, productos] = await Promise.all([
    obtenerConfiguracion(),
    prisma.producto.findMany({
      where: { estado: 1, stock: { gt: 0 } },
      orderBy: { nombre: "asc" },
    }),
  ]);
  const logoUrl = resolveLogoUrl(sistema.logo);

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <OrdenDetalleClient
        orden={{
          id: orden.id,
          estado: orden.estado,
          placa: orden.vehiculo?.placa || orden.equipo_serie || "S/P",
          equipo_tipo: orden.vehiculo?.tipo || orden.equipo_tipo || "Auto",
          equipo_marca: orden.vehiculo?.marca || orden.equipo_marca || "",
          equipo_modelo: orden.vehiculo?.modelo || orden.equipo_modelo || "",
          anio: orden.vehiculo?.anio ?? null,
          color: orden.vehiculo?.color || "",
          kilometraje: orden.kilometraje ?? null,
          nivel_combustible: orden.nivel_combustible || "",
          falla_reportada: orden.falla_reportada || "",
          observaciones_tecnicas: orden.observaciones_tecnicas || "",
          costo_mano_obra: Number(orden.costo_mano_obra ?? 0),
          total: Number(orden.total ?? 0),
          cliente_nombre: orden.cliente.nombre,
          cliente_telefono: orden.cliente.telefono || "",
          cliente_email: orden.cliente.email || "",
        }}
        repuestos={orden.repuestos.map((r) => ({
          id: r.id,
          producto_nombre: r.producto.nombre,
          cantidad: r.cantidad,
          precio_unitario: Number(r.precio_unitario),
          subtotal: Number(r.subtotal),
        }))}
        productosOptions={productos.map((p) => ({
          value: p.id,
          label: `${p.nombre} (Stock: ${p.stock ?? 0}) - ${sistema.simbolo_moneda}${Number(p.precio_venta ?? 0).toFixed(2)}`,
        }))}
        nombreSistema={sistema.nombre_sistema}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
