import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function VentaImprimirPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await getVerifiedSessionUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const id = Number(params.id);
  if (!id) redirect("/ventas");

  const venta = await prisma.venta.findUnique({
    where: { id },
    include: {
      cliente: true,
      detalles: { include: { producto: true } },
    },
  });
  if (!venta) redirect("/ventas");

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);
  const ticketNum = String(venta.id).padStart(6, "0");
  const barcodeCode = String(venta.id).padStart(8, "0");

  return (
    <div className="p-4">
      <PrintButton label="Imprimir Ticket" />

      <div className="mx-auto w-[80mm] bg-white p-3 text-center font-mono text-[11px] text-black shadow-sm print:shadow-none">
        <div className="mb-2.5 border-b border-dashed border-black pb-2">
          {logoUrl && (
            <img
              src={logoUrl}
              alt="Logo"
              className="mx-auto mb-1 max-h-10 object-contain"
            />
          )}
          <div className="text-xs font-bold">{sistema.nombre_sistema}</div>
          {sistema.direccion && <div>{sistema.direccion}</div>}
          {sistema.telefono && <div>Tel: {sistema.telefono}</div>}
          <div className="mt-2 font-bold">TICKET VENTA #{ticketNum}</div>
          {venta.estado === "anulada" && (
            <div className="my-1 border border-black px-1 py-0.5 text-[10px] font-bold uppercase">
              *** COMPROBANTE ANULADO ***
              {venta.motivo_anulacion ? ` (${venta.motivo_anulacion})` : ""}
            </div>
          )}
          <div>
            Fecha:{" "}
            {new Date(venta.fecha ?? new Date()).toLocaleString("es-PE")}
          </div>
        </div>

        <div className="mb-2.5 text-left">
          Cliente: {venta.cliente?.nombre || "Público General"}
        </div>

        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-dashed border-black">
              <th className="py-1 text-left">Prod</th>
              <th className="py-1 text-center">Cant</th>
              <th className="py-1 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {venta.detalles.map((d) => (
              <tr key={d.id}>
                <td className="py-0.5 text-left">
                  {d.producto.nombre.slice(0, 15)}
                </td>
                <td className="py-0.5 text-center">{d.cantidad}</td>
                <td className="py-0.5 text-right">
                  {sistema.simbolo_moneda}
                  {Number(d.subtotal).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-2 border-t border-dashed border-black pt-1.5 text-xs font-bold">
          TOTAL: {sistema.simbolo_moneda} {Number(venta.total).toFixed(2)}
        </div>

        <div className="mt-4 flex flex-col items-center">
          <img
            src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${barcodeCode}&scale=2&height=8&incltext=N`}
            alt="Barcode"
            className="max-h-[30px]"
          />
          <div>{barcodeCode}</div>
        </div>

        <div className="mt-2.5 text-[10px]">
          {sistema.mensaje_ticket || "¡Gracias por su preferencia!"}
        </div>
      </div>
    </div>
  );
}
