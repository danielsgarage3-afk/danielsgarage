import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import ClientePerfilClient from "./ClientePerfilClient";

export const dynamic = "force-dynamic";

export default async function ClientePerfilPage({
  searchParams,
}: {
  searchParams: Promise<{
    id?: string;
    tab?: string;
    page_ordenes?: string;
    page_ventas?: string;
  }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const id = Number(params.id);
  if (!id) redirect("/clientes");

  const cliente = await prisma.cliente.findUnique({ where: { id } });
  if (!cliente) redirect("/clientes");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const limite = 10;
  const totalOrdenes = await prisma.ordenServicio.count({
    where: { cliente_id: id },
  });
  const totalPaginasOrdenes = Math.max(1, Math.ceil(totalOrdenes / limite));
  const pageOrdenes = Math.min(
    Math.max(1, Number(params.page_ordenes ?? 1)),
    totalPaginasOrdenes
  );

  const totalVentas = await prisma.venta.count({
    where: { cliente_id: id, estado: { not: "anulada" } },
  });
  const totalPaginasVentas = Math.max(1, Math.ceil(totalVentas / limite));
  const pageVentas = Math.min(
    Math.max(1, Number(params.page_ventas ?? 1)),
    totalPaginasVentas
  );

  const [ordenesRaw, ventasRaw, vehiculosRaw, sumOrdenes, sumVentas] = await Promise.all([
    prisma.ordenServicio.findMany({
      where: { cliente_id: id },
      include: { vehiculo: { select: { placa: true, marca: true, modelo: true } } },
      orderBy: { id: "desc" },
      skip: (pageOrdenes - 1) * limite,
      take: limite,
    }),
    prisma.venta.findMany({
      where: { cliente_id: id },
      orderBy: { id: "desc" },
      skip: (pageVentas - 1) * limite,
      take: limite,
    }),
    prisma.vehiculo.findMany({
      where: { cliente_id: id },
      include: { _count: { select: { ordenes: true } } },
      orderBy: { id: "desc" },
    }),
    prisma.ordenServicio.aggregate({
      where: { cliente_id: id },
      _sum: { total: true },
    }),
    prisma.venta.aggregate({
      where: { cliente_id: id, estado: { not: "anulada" } },
      _sum: { total: true },
    }),
  ]);

  const totalGastado =
    Number(sumOrdenes._sum.total ?? 0) + Number(sumVentas._sum.total ?? 0);

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <ClientePerfilClient
        cliente={{
          id: cliente.id,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          email: cliente.email,
          direccion: cliente.direccion,
        }}
        simboloMoneda={sistema.simbolo_moneda}
        stats={{
          total_gastado: totalGastado,
          servicios_count: totalOrdenes,
          ventas_count: totalVentas,
        }}
        ordenes={ordenesRaw.map((o) => ({
          id: o.id,
          placa: o.vehiculo?.placa || o.equipo_serie || "S/P",
          equipo_tipo: o.equipo_tipo,
          equipo_marca: o.vehiculo?.marca || o.equipo_marca,
          equipo_modelo: o.vehiculo?.modelo || o.equipo_modelo,
          kilometraje: o.kilometraje,
          falla_reportada: o.falla_reportada,
          fecha_recepcion: (o.fecha_recepcion ?? new Date()).toISOString(),
          estado: o.estado,
          total: Number(o.total ?? 0),
        }))}
        vehiculos={vehiculosRaw.map((v) => ({
          id: v.id,
          placa: v.placa,
          tipo: v.tipo || "Auto",
          marca: v.marca,
          modelo: v.modelo || "",
          anio: v.anio,
          color: v.color || "",
          ordenes_count: v._count.ordenes,
        }))}
        ventas={ventasRaw.map((v) => ({
          id: v.id,
          fecha: (v.fecha ?? new Date()).toISOString(),
          total: Number(v.total),
        }))}
        tabInicial={params.tab || "ordenes"}
        paginationOrdenes={{
          pagina: pageOrdenes,
          totalPaginas: totalPaginasOrdenes,
          totalRegistros: totalOrdenes,
        }}
        paginationVentas={{
          pagina: pageVentas,
          totalPaginas: totalPaginasVentas,
          totalRegistros: totalVentas,
        }}
      />
    </AdminShell>
  );
}
