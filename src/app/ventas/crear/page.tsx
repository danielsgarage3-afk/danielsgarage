import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import PosClient from "./PosClient";

export const dynamic = "force-dynamic";

export default async function CrearVentaPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const [sistema, rawProductos, rawClientes] = await Promise.all([
    obtenerConfiguracion(),
    prisma.producto.findMany({
      where: { estado: 1, stock: { gt: 0 } },
      orderBy: { nombre: "asc" },
    }),
    prisma.cliente.findMany({
      where: { estado: 1 },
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
      <PosClient
        productos={rawProductos.map((p) => ({
          id: p.id,
          codigo: p.codigo || "",
          nombre: p.nombre,
          categoria: p.categoria || "repuesto",
          precio_venta: Number(p.precio_venta ?? 0),
          stock: p.stock ?? 0,
          imagen: p.imagen || null,
        }))}
        clientes={rawClientes.map((c) => ({
          value: c.id,
          label: `${c.nombre}${c.telefono ? ` — ${c.telefono}` : ""}`,
        }))}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
