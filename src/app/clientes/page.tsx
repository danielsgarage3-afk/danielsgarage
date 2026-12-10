import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import ClientesClient, { type ClienteRow } from "./ClientesClient";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawClientes = await prisma.cliente.findMany({
    orderBy: { id: "desc" },
  });

  const clientes: ClienteRow[] = rawClientes.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    telefono: c.telefono,
    email: c.email,
    direccion: c.direccion,
    estado: c.estado ?? 1,
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <ClientesClient clientes={clientes} />
    </AdminShell>
  );
}
