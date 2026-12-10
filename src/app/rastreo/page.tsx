import Link from "next/link";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RastreoPage({
  searchParams,
}: {
  searchParams: Promise<{ ticket?: string }>;
}) {
  const params = await searchParams;
  const ticket = (params.ticket || "").trim();
  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  let resultado: {
    id: number;
    fecha_recepcion: Date | null;
    estado: string;
    equipo_tipo: string | null;
    equipo_marca: string | null;
    equipo_modelo: string | null;
    equipo_serie: string | null;
    cliente_nombre: string;
  } | null = null;
  let error: string | null = null;

  if (ticket) {
    const cleanId = Number(ticket.replace(/^ORD-/i, ""));
    const upper = ticket.toUpperCase();

    const found = await prisma.ordenServicio.findFirst({
      where: {
        OR: [
          ...(Number.isInteger(cleanId) && cleanId > 0 ? [{ id: cleanId }] : []),
          { equipo_serie: upper },
          { vehiculo: { placa: upper } },
        ],
      },
      include: {
        cliente: { select: { nombre: true } },
        vehiculo: { select: { placa: true, tipo: true, marca: true, modelo: true } },
      },
      orderBy: { fecha_recepcion: "desc" },
    });

    if (found) {
      resultado = {
        id: found.id,
        fecha_recepcion: found.fecha_recepcion,
        estado: found.estado,
        equipo_tipo: found.vehiculo?.tipo || found.equipo_tipo,
        equipo_marca: found.vehiculo?.marca || found.equipo_marca,
        equipo_modelo: found.vehiculo?.modelo || found.equipo_modelo,
        equipo_serie: found.vehiculo?.placa || found.equipo_serie,
        cliente_nombre: found.cliente.nombre,
      };
    } else {
      error = `No se encontró ningún vehículo u orden registrada con el criterio: '${ticket}'`;
    }
  }

  const estado = resultado?.estado || "";
  const step1 = ["pendiente", "diagnostico", "reparado", "entregado"].includes(estado);
  const step2 = ["diagnostico", "reparado", "entregado"].includes(estado);
  const step3 = ["reparado", "entregado"].includes(estado);
  const step4 = estado === "entregado";

  return (
    <div className="min-h-screen bg-[#f0f2f5]">
      <nav className="mb-8 bg-white py-3.5 shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-center px-4">
          <Link
            href="/rastreo"
            className="flex items-center gap-2.5 text-lg font-bold text-slate-900 no-underline"
          >
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="h-10 object-contain" />
            ) : (
              <i className="fa-solid fa-screwdriver-wrench text-xl text-blue-600" />
            )}
            <span>{sistema.nombre_sistema}</span>
          </Link>
        </div>
      </nav>

      <div className="mx-auto max-w-[600px] px-4 pb-12">
        <div className="mb-8 rounded-2xl bg-white p-5 text-center shadow-md sm:p-10">
          <h3 className="mb-2 text-xl font-bold text-slate-900 sm:text-2xl">
            ¿Cómo va el servicio de mi vehículo?
          </h3>
          <p className="mb-6 text-sm text-slate-500">
            Ingresa tu número de orden o tu número de placa para consultar el estado en tiempo real.
          </p>

          <form
            action="/rastreo"
            method="GET"
            className="mx-auto flex max-w-[440px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm sm:flex-row"
          >
            <div className="flex flex-1 items-center">
              <span className="flex items-center bg-white px-3 text-slate-500">
                <i className="fa-solid fa-car" />
              </span>
              <input
                type="text"
                name="ticket"
                defaultValue={ticket}
                required
                placeholder="N° Orden (Ej: 1) o Placa (Ej: ABC-123)"
                className="w-full flex-1 px-2 py-3 text-sm uppercase text-slate-900 outline-none"
              />
            </div>
            <button
              type="submit"
              className="cursor-pointer bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <i className="fa-solid fa-magnifying-glass mr-1" /> Consultar
            </button>
          </form>

          {error && (
            <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <i className="fa-solid fa-circle-exclamation mr-2" />
              {error}
            </div>
          )}
        </div>

        {resultado && (
          <div className="rounded-2xl border-t-4 border-t-blue-600 bg-white p-6 shadow-md">
            <div className="mb-6 flex items-center justify-between">
              <h4 className="m-0 text-xl font-bold text-slate-900">
                Orden #{String(resultado.id).padStart(4, "0")}
              </h4>
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                Fecha:{" "}
                {new Date(
                  resultado.fecha_recepcion ?? new Date()
                ).toLocaleDateString("es-PE")}
              </span>
            </div>

            {/* Timeline 4 pasos */}
            <div className="relative my-6 grid grid-cols-4 gap-2 text-center text-xs">
              {[
                { label: "Recibido", icon: "fa-box-open", active: step1 },
                { label: "Diagnóstico", icon: "fa-stethoscope", active: step2 },
                { label: "Reparado", icon: "fa-wrench", active: step3 },
                { label: "Entregado", icon: "fa-check-double", active: step4 },
              ].map((s) => (
                <div
                  key={s.label}
                  className={`flex flex-col items-center ${
                    s.active
                      ? "font-bold text-blue-600 opacity-100"
                      : "text-slate-500 opacity-50"
                  }`}
                >
                  <div
                    className={`mb-2 flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                      s.active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-500"
                    }`}
                  >
                    <i className={`fa-solid ${s.icon}`} />
                  </div>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-sm md:grid-cols-2">
              <div>
                <small className="block text-xs text-slate-500">Vehículo</small>
                <div className="mt-0.5 font-bold text-slate-900">
                  <span className="mr-1.5 inline-block rounded bg-slate-900 px-2 py-0.5 font-mono text-xs text-white">
                    {resultado.equipo_serie || "S/P"}
                  </span>
                  {resultado.equipo_tipo} {resultado.equipo_marca}
                </div>
                <div className="text-xs text-slate-500">
                  {resultado.equipo_modelo}
                </div>
              </div>
              <div>
                <small className="block text-xs text-slate-500">
                  Propietario / Cliente
                </small>
                <strong className="text-slate-900">
                  {resultado.cliente_nombre}
                </strong>
              </div>
              <div className="col-span-full mt-1">
                <small className="block text-xs text-slate-500">
                  Estado del Vehículo
                </small>
                {estado === "cancelado" ? (
                  <div className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    <i className="fa-solid fa-ban mr-1.5" />
                    <strong>Esta orden fue anulada.</strong>
                  </div>
                ) : estado === "reparado" ? (
                  <div className="mt-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                    <i className="fa-solid fa-check-circle mr-1.5" />
                    <strong>¡Tu vehículo está listo!</strong> Puedes pasar al taller a retirarlo.
                  </div>
                ) : estado === "entregado" ? (
                  <div className="mt-1 rounded-lg bg-slate-200 px-3 py-2 text-xs text-slate-700">
                    <i className="fa-solid fa-flag-checkered mr-1.5" />
                    Vehículo entregado al cliente. ¡Gracias por tu confianza!
                  </div>
                ) : (
                  <span className="mt-1 inline-block text-sm font-bold uppercase text-blue-600">
                    <i className="fa-solid fa-gears mr-1" /> {estado}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 text-center">
              <Link
                href="/rastreo"
                className="inline-block rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 no-underline hover:bg-slate-50"
              >
                Nueva Consulta
              </Link>
            </div>
          </div>
        )}

        <div className="mt-10 text-center text-xs text-slate-500">
          &copy; {new Date().getFullYear()} {sistema.nombre_sistema} |{" "}
          <Link href="/login" className="text-slate-500 no-underline hover:underline">
            Acceso Interno
          </Link>
        </div>
      </div>
    </div>
  );
}
