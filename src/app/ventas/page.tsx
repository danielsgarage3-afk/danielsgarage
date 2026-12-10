import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import VentasClient, { type VentaRow } from "./VentasClient";

export const dynamic = "force-dynamic";

export default async function VentasPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawVentas = await prisma.venta.findMany({
    include: { cliente: { select: { nombre: true } } },
    orderBy: { id: "desc" },
  });

  const ventas: VentaRow[] = rawVentas.map((v) => ({
    id: v.id,
    fecha: (v.fecha ?? new Date()).toISOString(),
    cliente_nombre: v.cliente?.nombre ?? null,
    total: Number(v.total),
    estado: v.estado,
    motivo_anulacion: v.motivo_anulacion,
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <VentasClient
        ventas={ventas}
        simboloMoneda={sistema.simbolo_moneda}
        savedId={params.saved}
        userRole={user.rol}
      />
    </AdminShell>
  );
}
