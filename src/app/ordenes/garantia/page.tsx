import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function OrdenGarantiaPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const id = Number(params.id);
  if (!id) redirect("/ordenes");

  const orden = await prisma.ordenServicio.findUnique({
    where: { id },
    include: {
      cliente: true,
      repuestos: { include: { producto: true } },
    },
  });
  if (!orden) redirect("/ordenes");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);
  const ticket = `ORD-${String(orden.id).padStart(4, "0")}`;

  return (
    <div className="mx-auto max-w-[297mm] bg-white p-6 print:p-2">
      <PrintButton label="Imprimir Certificado de Garantía" />
      <div className="border-4 border-double border-slate-700 p-8 text-center font-serif">
        <div className="mb-3 flex flex-col items-center">
          {logoUrl && (
            <img src={logoUrl} alt="Logo" className="mb-2 max-h-16 object-contain" />
          )}
          <h1 className="inline-block border-b-2 border-slate-300 pb-1 text-3xl font-bold uppercase tracking-widest text-slate-800">
            Certificado de Garantía
          </h1>
          <div className="mt-1 text-xs uppercase tracking-wider text-slate-500">
            {sistema.nombre_sistema} — Orden {ticket}
          </div>
        </div>

        <p className="mx-auto my-4 max-w-2xl text-sm leading-relaxed text-slate-700">
          Por medio del presente documento se certifica que el vehículo{" "}
          <strong className="underline">
            {orden.equipo_tipo} {orden.equipo_marca} {orden.equipo_modelo} (Placa:{" "}
            {orden.equipo_serie || "S/P"})
          </strong>{" "}
          perteneciente a{" "}
          <strong className="underline">{orden.cliente.nombre}</strong> ha
          recibido servicio técnico especializado y cuenta con garantía sobre la
          mano de obra y los repuestos detallados a continuación.
        </p>

        <div className="mx-auto my-4 max-w-3xl rounded border border-slate-300 bg-slate-50 p-4 text-left font-sans text-xs">
          <div className="mb-2 font-bold uppercase text-slate-700">
            Repuestos e Insumos Instalados:
          </div>
          {orden.repuestos.length === 0 ? (
            <p className="m-0 text-slate-500">Solo servicio de mano de obra.</p>
          ) : (
            <ul className="m-0 list-disc pl-5">
              {orden.repuestos.map((r) => (
                <li key={r.id}>
                  {r.producto.nombre} (Cant: {r.cantidad})
                </li>
              ))}
            </ul>
          )}
          {sistema.terminos_orden && (
            <div className="mt-3 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
              <strong>Condiciones de Garantía:</strong> {sistema.terminos_orden}
            </div>
          )}
        </div>

        <div className="mx-auto mt-12 grid max-w-2xl grid-cols-2 gap-16 font-sans text-xs">
          <div className="border-t border-slate-500 pt-2">
            Conformidad del Cliente
          </div>
          <div className="border-t border-slate-500 pt-2">
            Responsable Técnico — {sistema.nombre_sistema}
          </div>
        </div>
      </div>
    </div>
  );
}
