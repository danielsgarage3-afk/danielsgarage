import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import HistorialClient, { type KardexRow } from "./HistorialClient";

export const dynamic = "force-dynamic";

export default async function ProductoHistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const id = Number(params.id);
  if (!id) redirect("/productos");

  const producto = await prisma.producto.findUnique({ where: { id } });
  if (!producto) redirect("/productos");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawMovs = await prisma.kardex.findMany({
    where: { producto_id: id },
    include: { usuario: { select: { nombre: true } } },
    orderBy: { id: "desc" },
  });

  const movimientos: KardexRow[] = rawMovs.map((m) => ({
    id: m.id,
    fecha: (m.fecha ?? new Date()).toISOString(),
    tipo: m.tipo,
    cantidad: m.cantidad,
    stock_actual: m.stock_actual,
    motivo: m.motivo,
    usuario_nombre: m.usuario?.nombre ?? "Sistema",
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <HistorialClient
        producto={{
          id: producto.id,
          codigo: producto.codigo || "",
          nombre: producto.nombre,
          stock: producto.stock ?? 0,
        }}
        movimientos={movimientos}
      />
    </AdminShell>
  );
}
