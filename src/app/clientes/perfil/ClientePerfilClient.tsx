"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { alertaExito, alertaError } from "@/lib/alerts";

export interface PerfilOrden {
  id: number;
  placa: string;
  equipo_tipo: string | null;
  equipo_marca: string | null;
  equipo_modelo: string | null;
  kilometraje: number | null;
  falla_reportada: string | null;
  fecha_recepcion: string;
  estado: string;
  total: number;
}

export interface PerfilVehiculo {
  id: number;
  placa: string;
  tipo: string;
  marca: string;
  modelo: string;
  anio: number | null;
  color: string;
  ordenes_count: number;
}

export interface PerfilVenta {
  id: number;
  fecha: string;
  total: number;
}

interface ClientePerfilClientProps {
  cliente: {
    id: number;
    nombre: string;
    telefono: string | null;
    email: string | null;
    direccion: string | null;
  };
  simboloMoneda: string;
  stats: {
    total_gastado: number;
    servicios_count: number;
    ventas_count: number;
  };
  ordenes: PerfilOrden[];
  vehiculos: PerfilVehiculo[];
  ventas: PerfilVenta[];
  tabInicial: string;
  paginationOrdenes: {
    pagina: number;
    totalPaginas: number;
    totalRegistros: number;
  };
  paginationVentas: {
    pagina: number;
    totalPaginas: number;
    totalRegistros: number;
  };
}

export default function ClientePerfilClient({
  cliente,
  simboloMoneda,
  stats,
  ordenes,
  vehiculos,
  ventas,
  tabInicial,
  paginationOrdenes,
  paginationVentas,
}: ClientePerfilClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"ordenes" | "vehiculos" | "ventas" | "info">(
    tabInicial === "ventas"
      ? "ventas"
      : tabInicial === "vehiculos"
      ? "vehiculos"
      : tabInicial === "info"
      ? "info"
      : "ordenes"
  );
  const [filtroPlaca, setFiltroPlaca] = useState("");
  const [nombre, setNombre] = useState(cliente.nombre);
  const [telefono, setTelefono] = useState(cliente.telefono || "");
  const [email, setEmail] = useState(cliente.email || "");
  const [direccion, setDireccion] = useState(cliente.direccion || "");
  const [saving, setSaving] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/clientes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: cliente.id,
        nombre,
        telefono,
        email,
        direccion,
      }),
    });
    setSaving(false);
    if (res.ok) {
      alertaExito("Datos actualizados correctamente.");
      router.refresh();
    } else {
      alertaError("No se pudieron actualizar los datos.");
    }
  };

  return (
    <div>
      {/* Cabecera */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-blue-600 text-2xl font-bold text-white">
            {cliente.nombre.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h2 className="m-0 text-2xl font-bold text-slate-900">
              {cliente.nombre}
            </h2>
            <div className="text-sm text-slate-500">
              <i className="fa-solid fa-envelope mr-1" />
              {cliente.email || "Sin email"} |{" "}
              <i className="fa-solid fa-phone mx-1" />
              {cliente.telefono || "Sin teléfono"}
            </div>
          </div>
        </div>
        <Link
          href="/clientes"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
        >
          <i className="fa-solid fa-arrow-left" /> Volver
        </Link>
      </div>

      {/* 3 KPIs */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="taller-card border-l-4 border-l-emerald-500 p-5">
          <h6 className="mb-1 text-xs font-semibold uppercase text-slate-500">
            Valor del Cliente (LTV)
          </h6>
          <h3 className="m-0 text-2xl font-bold text-emerald-600">
            {simboloMoneda} {stats.total_gastado.toFixed(2)}
          </h3>
          <small className="text-xs text-slate-500">
            Total histórico invertido
          </small>
        </div>
        <div className="taller-card border-l-4 border-l-blue-600 p-5">
          <h6 className="mb-1 text-xs font-semibold uppercase text-slate-500">
            Servicios Técnicos
          </h6>
          <h3 className="m-0 text-2xl font-bold text-blue-600">
            {stats.servicios_count}
          </h3>
          <small className="text-xs text-slate-500">Vehículos atendidos</small>
        </div>
        <div className="taller-card border-l-4 border-l-cyan-500 p-5">
          <h6 className="mb-1 text-xs font-semibold uppercase text-slate-500">
            Compras Realizadas
          </h6>
          <h3 className="m-0 text-2xl font-bold text-cyan-600">
            {stats.ventas_count}
          </h3>
          <small className="text-xs text-slate-500">Ventas de mostrador</small>
        </div>
      </div>

      {/* Tabs Card */}
      <div className="taller-card overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-white px-4 pt-3">
          <button
            type="button"
            onClick={() => setTab("ordenes")}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === "ordenes"
                ? "border-[#ff5500] text-[#ff5500]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <i className="fa-solid fa-screwdriver-wrench mr-2" />
            Historial de Servicios ({paginationOrdenes.totalRegistros})
          </button>
          <button
            type="button"
            onClick={() => setTab("vehiculos")}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === "vehiculos"
                ? "border-[#ff5500] text-[#ff5500]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <i className="fa-solid fa-car mr-2" />
            Vehículos ({vehiculos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("ventas")}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === "ventas"
                ? "border-[#ff5500] text-[#ff5500]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <i className="fa-solid fa-cart-shopping mr-2" />
            Historial de Compras ({paginationVentas.totalRegistros})
          </button>
          <button
            type="button"
            onClick={() => setTab("info")}
            className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === "info"
                ? "border-[#ff5500] text-[#ff5500]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <i className="fa-solid fa-user-gear mr-2" />
            Datos Personales
          </button>
        </div>

        <div className="p-5">
          {tab === "ordenes" && (
            <>
              {ordenes.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <i className="fa-solid fa-clipboard-list mb-3 text-4xl opacity-40" />
                  <p>Este cliente aún no ha ingresado vehículos a taller.</p>
                </div>
              ) : (
                <>
                  {vehiculos.length > 1 && (
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Filtrar por vehículo:
                      </span>
                      <button
                        type="button"
                        onClick={() => setFiltroPlaca("")}
                        className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${
                          filtroPlaca === ""
                            ? "bg-[#ff5500] text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        Todos
                      </button>
                      {vehiculos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setFiltroPlaca(v.placa)}
                          className={`cursor-pointer rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                            filtroPlaca === v.placa
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {v.placa} · {v.marca}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                        <tr className="whitespace-nowrap md:whitespace-normal">
                          <th className="px-4 py-3">Ticket</th>
                          <th className="px-4 py-3">Vehículo / Placa / Falla</th>
                          <th className="px-4 py-3">Fecha</th>
                          <th className="px-4 py-3">Estado</th>
                          <th className="px-4 py-3 text-right">Monto</th>
                          <th className="px-4 py-3 text-right">Ver</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ordenes
                          .filter((o) => !filtroPlaca || o.placa === filtroPlaca)
                          .map((o) => {
                          const badge =
                            o.estado === "pendiente"
                              ? "bg-amber-100 text-amber-800"
                              : o.estado === "reparado"
                              ? "bg-blue-100 text-blue-800"
                              : o.estado === "entregado"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700";
                          return (
                            <tr
                              key={o.id}
                              className="whitespace-nowrap hover:bg-slate-50 md:whitespace-normal"
                            >
                              <td className="px-4 py-3 font-bold">
                                ORD-{String(o.id).padStart(4, "0")}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2 font-semibold text-slate-800">
                                  <span className="inline-block whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                                    {o.placa}
                                  </span>
                                  <span>
                                    {o.equipo_marca} {o.equipo_modelo}
                                  </span>
                                  {o.kilometraje && (
                                    <span className="text-xs font-normal text-slate-400">
                                      ({o.kilometraje.toLocaleString()} km)
                                    </span>
                                  )}
                                </div>
                                <small className="text-slate-500">
                                  {o.falla_reportada}
                                </small>
                              </td>
                              <td className="px-4 py-3">
                                {new Date(o.fecha_recepcion).toLocaleDateString("es-PE")}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badge}`}
                                >
                                  {o.estado}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-bold">
                                {simboloMoneda}
                                {o.total.toFixed(2)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Link
                                  href={`/ordenes/detalle?id=${o.id}`}
                                  className="inline-flex items-center rounded border border-blue-200 px-2.5 py-1 text-xs text-blue-600 hover:bg-blue-50"
                                >
                                  <i className="fa-solid fa-eye" />
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {paginationOrdenes.totalPaginas > 1 && (
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>
                        Página {paginationOrdenes.pagina} de{" "}
                        {paginationOrdenes.totalPaginas}
                      </span>
                      <div className="flex gap-1">
                        {paginationOrdenes.pagina > 1 && (
                          <Link
                            href={`/clientes/perfil?id=${cliente.id}&tab=ordenes&page_ordenes=${paginationOrdenes.pagina - 1}`}
                            className="rounded border border-slate-200 px-2.5 py-1 text-slate-700 no-underline hover:bg-slate-50"
                          >
                            Anterior
                          </Link>
                        )}
                        {paginationOrdenes.pagina < paginationOrdenes.totalPaginas && (
                          <Link
                            href={`/clientes/perfil?id=${cliente.id}&tab=ordenes&page_ordenes=${paginationOrdenes.pagina + 1}`}
                            className="rounded border border-slate-200 px-2.5 py-1 text-slate-700 no-underline hover:bg-slate-50"
                          >
                            Siguiente
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === "vehiculos" && (
            <>
              {vehiculos.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <i className="fa-solid fa-car mb-3 text-4xl opacity-40" />
                  <p>Este cliente aún no tiene vehículos registrados.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {vehiculos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                    >
                      <div>
                        <span className="mb-1 inline-block rounded bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-white">
                          {v.placa}
                        </span>
                        <div className="font-bold text-slate-900">
                          {v.marca} {v.modelo}{" "}
                          {v.anio ? `(${v.anio})` : ""}
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.tipo} {v.color ? `· ${v.color}` : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-slate-700">
                          {v.ordenes_count}{" "}
                          {v.ordenes_count === 1 ? "servicio" : "servicios"}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setFiltroPlaca(v.placa);
                            setTab("ordenes");
                          }}
                          className="mt-1.5 cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                        >
                          Ver reparaciones
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "ventas" && (
            <>
              {ventas.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <i className="fa-solid fa-basket-shopping mb-3 text-4xl opacity-40" />
                  <p>No ha realizado compras directas en tienda.</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                        <tr className="whitespace-nowrap md:whitespace-normal">
                          <th className="px-4 py-3">Ticket Venta</th>
                          <th className="px-4 py-3">Fecha</th>
                          <th className="px-4 py-3 text-right">Total</th>
                          <th className="px-4 py-3 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ventas.map((v) => (
                          <tr
                            key={v.id}
                            className="whitespace-nowrap hover:bg-slate-50 md:whitespace-normal"
                          >
                            <td className="px-4 py-3 font-bold">
                              TICKET #{String(v.id).padStart(6, "0")}
                            </td>
                            <td className="px-4 py-3">
                              {new Date(v.fecha).toLocaleString("es-PE")}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-emerald-600">
                              {simboloMoneda}
                              {v.total.toFixed(2)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link
                                href={`/ventas/imprimir?id=${v.id}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 no-underline hover:bg-red-50"
                              >
                                <i className="fa-solid fa-file-pdf" /> PDF
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {paginationVentas.totalPaginas > 1 && (
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>
                        Página {paginationVentas.pagina} de{" "}
                        {paginationVentas.totalPaginas}
                      </span>
                      <div className="flex gap-1">
                        {paginationVentas.pagina > 1 && (
                          <Link
                            href={`/clientes/perfil?id=${cliente.id}&tab=ventas&page_ventas=${paginationVentas.pagina - 1}`}
                            className="rounded border border-slate-200 px-2.5 py-1 text-slate-700 no-underline hover:bg-slate-50"
                          >
                            Anterior
                          </Link>
                        )}
                        {paginationVentas.pagina < paginationVentas.totalPaginas && (
                          <Link
                            href={`/clientes/perfil?id=${cliente.id}&tab=ventas&page_ventas=${paginationVentas.pagina + 1}`}
                            className="rounded border border-slate-200 px-2.5 py-1 text-slate-700 no-underline hover:bg-slate-50"
                          >
                            Siguiente
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === "info" && (
            <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff5500]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff5500]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff5500]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Dirección
                </label>
                <input
                  type="text"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#ff5500]"
                />
              </div>
              <div className="col-span-full flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
                >
                  <i className="fa-solid fa-save" />{" "}
                  {saving ? "Guardando..." : "Actualizar Datos"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
