import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function OrdenImprimirPage({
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
    <div className="mx-auto max-w-[210mm] bg-white p-8 text-slate-900 print:p-4">
      <PrintButton label="Imprimir Orden A4" />

      <div className="mb-6 flex items-start justify-between border-b-2 border-slate-800 pb-4">
        <div className="flex items-center gap-4">
          {logoUrl && (
            <img src={logoUrl} alt="Logo" className="max-h-16 max-w-28 object-contain" />
          )}
          <div>
            <h1 className="m-0 text-xl font-extrabold uppercase">
              {sistema.nombre_sistema}
            </h1>
            <p className="m-0 text-xs text-slate-600">{sistema.direccion}</p>
            <p className="m-0 text-xs text-slate-600">
              {sistema.telefono} {sistema.email ? `| ${sistema.email}` : ""}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold uppercase text-slate-500">
            Orden de Servicio
          </div>
          <div className="font-mono text-2xl font-extrabold text-[#ff5500]">
            {ticket}
          </div>
          <div className="text-xs text-slate-500">
            Fecha:{" "}
            {new Date(orden.fecha_recepcion ?? new Date()).toLocaleString("es-PE")}
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 text-sm">
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="mb-1 text-xs font-bold uppercase text-slate-500">
            Datos del Cliente
          </div>
          <p className="m-0 font-bold">{orden.cliente.nombre}</p>
          <p className="m-0 text-xs text-slate-600">
            Tel: {orden.cliente.telefono || "—"}
          </p>
          <p className="m-0 text-xs text-slate-600">
            Email: {orden.cliente.email || "—"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="mb-1 text-xs font-bold uppercase text-slate-500">
            Datos del Vehículo
          </div>
          <p className="m-0 font-bold">
            {orden.equipo_tipo} {orden.equipo_marca} {orden.equipo_modelo}
          </p>
          <p className="m-0 text-xs text-slate-600">
            Placa / Serie:{" "}
            <strong className="font-mono">{orden.equipo_serie || "S/P"}</strong>
          </p>
          <p className="m-0 text-xs text-slate-600">
            Estado: <strong className="uppercase">{orden.estado}</strong>
          </p>
        </div>
      </div>

      <div className="mb-5 space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
        <div>
          <strong className="text-xs uppercase text-slate-500">
            Falla Reportada:
          </strong>
          <p className="m-0 text-slate-800">{orden.falla_reportada}</p>
        </div>
        {orden.observaciones_tecnicas && (
          <div className="border-t border-slate-100 pt-2">
            <strong className="text-xs uppercase text-slate-500">
              Diagnóstico / Observaciones Técnicas:
            </strong>
            <p className="m-0 whitespace-pre-line text-slate-800">
              {orden.observaciones_tecnicas}
            </p>
          </div>
        )}
      </div>

      <table className="mb-5 w-full border-collapse border border-slate-200 text-sm">
        <thead className="bg-slate-100 text-xs uppercase">
          <tr>
            <th className="border border-slate-200 px-3 py-2 text-left">
              Descripción
            </th>
            <th className="border border-slate-200 px-3 py-2 text-center">
              Cant.
            </th>
            <th className="border border-slate-200 px-3 py-2 text-right">
              P. Unit
            </th>
            <th className="border border-slate-200 px-3 py-2 text-right">
              Subtotal
            </th>
          </tr>
        </thead>
        <tbody>
          {orden.repuestos.map((r) => (
            <tr key={r.id}>
              <td className="border border-slate-200 px-3 py-1.5">
                {r.producto.nombre}
              </td>
              <td className="border border-slate-200 px-3 py-1.5 text-center">
                {r.cantidad}
              </td>
              <td className="border border-slate-200 px-3 py-1.5 text-right">
                {sistema.simbolo_moneda}
                {Number(r.precio_unitario).toFixed(2)}
              </td>
              <td className="border border-slate-200 px-3 py-1.5 text-right">
                {sistema.simbolo_moneda}
                {Number(r.subtotal).toFixed(2)}
              </td>
            </tr>
          ))}
          <tr>
            <td
              colSpan={3}
              className="border border-slate-200 px-3 py-1.5 text-right font-semibold"
            >
              Mano de Obra / Servicio:
            </td>
            <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold">
              {sistema.simbolo_moneda}
              {Number(orden.costo_mano_obra ?? 0).toFixed(2)}
            </td>
          </tr>
          <tr className="bg-slate-900 text-white">
            <td colSpan={3} className="px-3 py-2 text-right font-bold">
              TOTAL A PAGAR:
            </td>
            <td className="px-3 py-2 text-right font-bold">
              {sistema.simbolo_moneda}
              {Number(orden.total ?? 0).toFixed(2)}
            </td>
          </tr>
        </tbody>
      </table>

      {sistema.terminos_orden && (
        <div className="mb-8 rounded border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
          <strong>Términos y Condiciones:</strong> {sistema.terminos_orden}
        </div>
      )}

      <div className="mt-12 grid grid-cols-2 gap-12 text-center text-xs">
        <div className="border-t border-slate-400 pt-2">
          Firma del Cliente
        </div>
        <div className="border-t border-slate-400 pt-2">
          Firma / Sello del Taller
        </div>
      </div>
    </div>
  );
}
