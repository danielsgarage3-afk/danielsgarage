import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import UsuariosClient, { type UsuarioRow } from "./UsuariosClient";

export const dynamic = "force-dynamic";

export default async function UsuariosPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");
  if (user.rol !== "admin") redirect("/");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawUsuarios = await prisma.usuario.findMany({
    orderBy: { id: "desc" },
    select: { id: true, nombre: true, email: true, rol: true, estado: true },
  });

  const usuarios: UsuarioRow[] = rawUsuarios.map((u) => ({
    id: u.id,
    nombre: u.nombre,
    email: u.email,
    rol: u.rol || "tecnico",
    estado: u.estado ?? 1,
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <UsuariosClient usuarios={usuarios} currentUserId={user.id} />
    </AdminShell>
  );
}
