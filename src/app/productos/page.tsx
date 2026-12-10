import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import AdminShell from "@/components/AdminShell";
import ProductosClient, { type ProductoRow } from "./ProductosClient";

export const dynamic = "force-dynamic";

export default async function ProductosPage() {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const rawProductos = await prisma.producto.findMany({
    orderBy: { id: "desc" },
  });

  const productos: ProductoRow[] = rawProductos.map((p) => ({
    id: p.id,
    codigo: p.codigo || "",
    nombre: p.nombre,
    categoria: p.categoria || "repuesto",
    stock: p.stock ?? 0,
    precio_compra: Number(p.precio_compra ?? 0),
    precio_venta: Number(p.precio_venta ?? 0),
    imagen: p.imagen,
    estado: p.estado ?? 1,
  }));

  return (
    <AdminShell
      user={user}
      nombreSistema={sistema.nombre_sistema}
      logoUrl={logoUrl}
    >
      <ProductosClient
        productos={productos}
        simboloMoneda={sistema.simbolo_moneda}
      />
    </AdminShell>
  );
}
