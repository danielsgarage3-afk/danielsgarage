import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import {
  obtenerConfiguracion,
  resolveLogoUrl,
  resolveFaviconUrl,
} from "@/lib/config";
import AdminShell from "@/components/AdminShell";
import ConfiguracionForm from "./ConfiguracionForm";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");
  if (user.rol !== "admin") redirect("/");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);
  const faviconUrl = resolveFaviconUrl(sistema.favicon);

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <ConfiguracionForm
        datos={sistema}
        logoUrl={logoUrl}
        faviconUrl={faviconUrl}
        adminUser={{ nombre: user.nombre, email: user.email }}
      />
    </AdminShell>
  );
}
