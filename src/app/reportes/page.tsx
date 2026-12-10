import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { getReporteGerencialData } from "@/lib/reportesData";
import AdminShell from "@/components/AdminShell";
import ReportesClient from "./ReportesClient";

export const dynamic = "force-dynamic";

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");
  if (user.rol !== "admin") redirect("/");

  const params = await searchParams;
  const now = new Date();
  const defaultDesde = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const defaultHasta = now.toISOString().slice(0, 10);

  const fechaInicio = params.desde || defaultDesde;
  const fechaFin = params.hasta || defaultHasta;

  const [sistema, reporteData] = await Promise.all([
    obtenerConfiguracion(),
    getReporteGerencialData(fechaInicio, fechaFin),
  ]);
  const logoUrl = resolveLogoUrl(sistema.logo);

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <ReportesClient
        data={reporteData}
        nombreSistema={sistema.nombre_sistema}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
