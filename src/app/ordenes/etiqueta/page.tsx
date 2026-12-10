import { redirect } from "next/navigation";
import { getVerifiedSessionUser } from "@/lib/session";
import { obtenerConfiguracion } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function OrdenEtiquetaPage({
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
    include: { cliente: true },
  });
  if (!orden) redirect("/ordenes");

  const sistema = await obtenerConfiguracion();
  const ticket = `ORD-${String(orden.id).padStart(4, "0")}`;
  const qrUrl = `https://bwipjs-api.metafloor.com/?bcid=qrcode&text=${encodeURIComponent(
    `/rastreo?ticket=${ticket}`
  )}&scale=3`;

  return (
    <div className="p-4">
      <PrintButton label="Imprimir Etiqueta" />
      <div className="mx-auto w-[80mm] border-2 border-dashed border-slate-400 bg-white p-3 text-center">
        <div className="text-[10px] font-bold uppercase">
          {sistema.nombre_sistema.slice(0, 20)}
        </div>
        <div className="my-0.5 text-base font-bold">{ticket}</div>
        <div className="my-0.5 inline-block bg-black px-2 py-0.5 font-mono text-xs font-bold text-white">
          {orden.equipo_serie || "S/P"}
        </div>
        <div className="text-[10px] font-semibold text-slate-700">
          {orden.equipo_marca} {orden.equipo_modelo}
        </div>
        <div className="my-1.5 flex justify-center">
          <img src={qrUrl} alt="QR" className="h-[50px] w-[50px]" />
        </div>
        <div className="truncate text-[10px]">{orden.cliente.nombre}</div>
        <div className="text-[9px] text-slate-500">
          {new Date(orden.fecha_recepcion ?? new Date()).toLocaleString("es-PE")}
        </div>
      </div>
    </div>
  );
}
