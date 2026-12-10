import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import GastosClient, { type GastoRow } from "./GastosClient";

export const dynamic = "force-dynamic";

export default async function GastosPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");
  if (user.rol !== "admin") redirect("/");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawGastos = await prisma.gasto.findMany({
    include: { usuario: { select: { nombre: true } } },
    orderBy: { id: "desc" },
  });

  const gastos: GastoRow[] = rawGastos.map((g) => ({
    id: g.id,
    fecha: (g.fecha ?? new Date()).toISOString(),
    descripcion: g.descripcion,
    categoria: g.categoria || "General",
    usuario_nombre: g.usuario?.nombre ?? "Sistema",
    monto: Number(g.monto),
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <GastosClient
        gastos={gastos}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
