import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { needsInitialSetup } from "@/lib/setup";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma, withDbRetry } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (await needsInitialSetup()) {
    redirect("/setup");
  }

  const user = await getVerifiedSessionUser();
  if (!user) {
    redirect("/login");
  }

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const now = new Date();
  const inicioHoy = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0
  );
  const finHoy = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59
  );
  const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const finMes = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const diasRanges = Array.from({ length: 7 }, (_, idx) => {
    const offset = 6 - idx;
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    return {
      label: d.toLocaleDateString("es-PE", { weekday: "short", day: "numeric" }),
      dStart: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0),
      dEnd: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59),
    };
  });

  const inicioRango = diasRanges[0].dStart < inicioMes ? diasRanges[0].dStart : inicioMes;
  const finRango = finHoy > finMes ? finHoy : finMes;

  const [
    ventasRango,
    serviciosRango,
    gastosMes,
    pendientes,
    listosOrdenes,
    stockCritico,
    recientesRaw,
    clientesCount,
    vehiculosCount,
    productosCount,
  ] = await withDbRetry(() =>
    Promise.all([
      prisma.venta.findMany({
        where: {
          estado: { not: "anulada" },
          fecha: { gte: inicioRango, lte: finRango },
        },
        select: { fecha: true, total: true },
      }),
      prisma.ordenServicio.findMany({
        where: {
          estado: "entregado",
          fecha_recepcion: { gte: inicioRango, lte: finRango },
        },
        select: { fecha_recepcion: true, total: true },
      }),
      prisma.gasto.aggregate({
        where: { fecha: { gte: inicioMes, lte: finMes } },
        _sum: { monto: true },
      }),
      prisma.ordenServicio.count({
        where: { estado: { in: ["pendiente", "diagnostico"] } },
      }),
      prisma.ordenServicio.findMany({
        where: { estado: "reparado" },
        include: {
          cliente: { select: { nombre: true } },
          vehiculo: { select: { placa: true, marca: true, modelo: true } },
        },
        orderBy: { id: "desc" },
      }),
      prisma.producto.findMany({
        where: { estado: 1, stock: { lte: 5 } },
        orderBy: [{ stock: "asc" }, { nombre: "asc" }],
        take: 6,
      }),
      prisma.ordenServicio.findMany({
        take: 5,
        orderBy: { id: "desc" },
        include: {
          cliente: { select: { nombre: true } },
          vehiculo: { select: { placa: true, marca: true, modelo: true } },
        },
      }),
      prisma.cliente.count({ where: { estado: 1 } }),
      prisma.vehiculo.count(),
      prisma.producto.count({ where: { estado: 1 } }),
    ])
  );

  const sumInRange = <T,>(
    items: T[],
    getDate: (item: T) => Date | null | undefined,
    getAmount: (item: T) => unknown,
    start: Date,
    end: Date
  ) =>
    items.reduce((acc, item) => {
      const d = getDate(item);
      return d && d >= start && d <= end ? acc + Number(getAmount(item) ?? 0) : acc;
    }, 0);

  const ingresosHoy =
    sumInRange(ventasRango, (v) => v.fecha, (v) => v.total, inicioHoy, finHoy) +
    sumInRange(serviciosRango, (o) => o.fecha_recepcion, (o) => o.total, inicioHoy, finHoy);
  const ingresosMes =
    sumInRange(ventasRango, (v) => v.fecha, (v) => v.total, inicioMes, finMes) +
    sumInRange(serviciosRango, (o) => o.fecha_recepcion, (o) => o.total, inicioMes, finMes);
  const semanaData = diasRanges.map((r) => ({
    label: r.label,
    taller: sumInRange(serviciosRango, (o) => o.fecha_recepcion, (o) => o.total, r.dStart, r.dEnd),
    pos: sumInRange(ventasRango, (v) => v.fecha, (v) => v.total, r.dStart, r.dEnd),
  }));
  const totalGastosMes = Number(gastosMes._sum.monto ?? 0);
  const utilidadMes = ingresosMes - totalGastosMes;
  const montoPorCobrar = listosOrdenes.reduce(
    (acc, o) => acc + Number(o.total ?? 0),
    0
  );

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <DashboardClient
        simboloMoneda={sistema.simbolo_moneda}
        kpis={{
          pendientes,
          listos: listosOrdenes.length,
          montoPorCobrar,
          ingresosHoy,
          ingresosMes,
          gastosMes: totalGastosMes,
          utilidadMes,
          clientesCount,
          vehiculosCount,
          productosCount,
        }}
        listosOrdenes={listosOrdenes.slice(0, 5).map((o) => ({
          id: o.id,
          cliente: o.cliente.nombre,
          placa: o.vehiculo?.placa || o.equipo_serie || "S/P",
          vehiculo: `${o.vehiculo?.marca || o.equipo_marca || ""} ${
            o.vehiculo?.modelo || o.equipo_modelo || ""
          }`.trim(),
          total: Number(o.total ?? 0),
        }))}
        stockCritico={stockCritico.map((p) => ({
          id: p.id,
          codigo: p.codigo || `ID-${p.id}`,
          nombre: p.nombre,
          stock: p.stock ?? 0,
        }))}
        recientes={recientesRaw.map((o) => ({
          id: o.id,
          cliente: o.cliente.nombre,
          placa: o.vehiculo?.placa || o.equipo_serie || "S/P",
          equipo_marca: o.vehiculo?.marca || o.equipo_marca || "",
          equipo_modelo: o.vehiculo?.modelo || o.equipo_modelo || "",
          fecha_recepcion: (o.fecha_recepcion ?? now).toISOString(),
          estado: o.estado,
          total: Number(o.total ?? 0),
        }))}
        chartSemana={{
          labels: semanaData.map((d) => d.label),
          taller: semanaData.map((d) => d.taller),
          pos: semanaData.map((d) => d.pos),
        }}
      />
    </AdminShell>
  );
}
