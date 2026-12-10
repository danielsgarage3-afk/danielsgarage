"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import SearchSelect, { type SelectOption } from "@/components/ui/SearchSelect";
import { alertaExito, alertaError } from "@/lib/alerts";

export interface VehiculoOrdenResumen {
  id: number;
  fecha_recepcion: string;
  estado: string;
  kilometraje: number | null;
  falla_reportada: string;
  total: number;
}

export interface VehiculoRow extends Record<string, unknown> {
  id: number;
  cliente_id: number;
  cliente_nombre: string;
  placa: string;
  tipo: string;
  marca: string;
  modelo: string;
  anio: number | null;
  color: string;
  vin_chasis: string;
  ordenes_count: number;
  ordenes: VehiculoOrdenResumen[];
}

interface VehiculosClientProps {
  vehiculos: VehiculoRow[];
  clientes: SelectOption[];
  simboloMoneda: string;
}

export default function VehiculosClient({
  vehiculos,
  clientes,
  simboloMoneda,
}: VehiculosClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [clienteId, setClienteId] = useState("");
  const [placa, setPlaca] = useState("");
  const [tipo, setTipo] = useState("Automóvil / Sedán");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [anio, setAnio] = useState("");
  const [color, setColor] = useState("");
  const [vinChasis, setVinChasis] = useState("");
  const [loading, setLoading] = useState(false);

  const [historialVehiculo, setHistorialVehiculo] = useState<VehiculoRow | null>(null);
  const [historialPage, setHistorialPage] = useState(1);
  const [filtroTipo, setFiltroTipo] = useState("");

  const HISTORIAL_PAGE_SIZE = 5;
  const ESTADO_BADGE: Record<string, string> = {
    pendiente: "bg-amber-100 text-amber-800",
    diagnostico: "bg-sky-100 text-sky-800",
    reparado: "bg-blue-100 text-blue-800",
    entregado: "bg-emerald-100 text-emerald-800",
    cancelado: "bg-red-100 text-red-700",
  };
  const ESTADO_LABEL: Record<string, string> = {
    pendiente: "Pendiente",
    diagnostico: "En Diagnóstico",
    reparado: "Reparado",
    entregado: "Entregado",
    cancelado: "Anulada",
  };

  const vehiculosFiltrados = useMemo(
    () => vehiculos.filter((v) => !filtroTipo || v.tipo === filtroTipo),
    [vehiculos, filtroTipo]
  );

  const abrirCrear = () => {
    setEditId(null);
    setClienteId("");
    setPlaca("");
    setTipo("Automóvil / Sedán");
    setMarca("");
    setModelo("");
    setAnio("");
    setColor("");
    setVinChasis("");
    setModalOpen(true);
  };

  const abrirEditar = (v: VehiculoRow) => {
    setEditId(v.id);
    setClienteId(String(v.cliente_id));
    setPlaca(v.placa);
    setTipo(v.tipo || "Automóvil / Sedán");
    setMarca(v.marca);
    setModelo(v.modelo || "");
    setAnio(v.anio ? String(v.anio) : "");
    setColor(v.color || "");
    setVinChasis(v.vin_chasis || "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId) {
      alertaError("Selecciona un propietario.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/vehiculos", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editId ? { id: editId } : {}),
          cliente_id: Number(clienteId),
          placa,
          tipo,
          marca,
          modelo,
          anio: anio ? Number(anio) : null,
          color,
          vin_chasis: vinChasis,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al guardar.");
      } else {
        setModalOpen(false);
        alertaExito(
          editId
            ? "Datos del vehículo actualizados."
            : "Vehículo registrado correctamente."
        );
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const columns: ColumnDef<VehiculoRow>[] = [
    {
      key: "placa",
      header: "Placa",
      exportValue: (v) => v.placa,
      render: (v) => (
        <span className="inline-flex items-center rounded border border-slate-600 bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white">
          <i className="fa-solid fa-car mr-1.5 text-amber-400" />
          {v.placa}
        </span>
      ),
    },
    {
      key: "marca",
      header: "Vehículo",
      exportValue: (v) => `${v.marca} ${v.modelo} ${v.anio ?? ""}`,
      render: (v) => (
        <div>
          <div className="font-bold text-slate-900">
            {v.marca} {v.modelo}{" "}
            {v.anio ? <span className="text-slate-500">({v.anio})</span> : null}
          </div>
          <small className="text-xs text-slate-500">
            {v.tipo} {v.color ? `· ${v.color}` : ""}
          </small>
        </div>
      ),
    },
    {
      key: "cliente_nombre",
      header: "Propietario",
      exportValue: (v) => v.cliente_nombre,
      render: (v) => (
        <Link
          href={`/clientes/perfil?id=${v.cliente_id}`}
          className="font-semibold text-blue-600 no-underline hover:underline"
        >
          {v.cliente_nombre}
        </Link>
      ),
    },
    {
      key: "ordenes_count",
      header: "Visitas al Taller",
      exportValue: (v) => v.ordenes_count,
      render: (v) => (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
          {v.ordenes_count} {v.ordenes_count === 1 ? "orden" : "órdenes"}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      sortable: false,
      className: "text-right",
      render: (v) => (
        <div className="inline-flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              setHistorialPage(1);
              setHistorialVehiculo(v);
            }}
            title="Ver Historial de Reparaciones"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-slate-50"
          >
            <i className="fa-solid fa-clock-rotate-left mr-1" /> Historial
          </button>
          <button
            type="button"
            onClick={() => abrirEditar(v)}
            title="Editar Vehículo"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <i className="fa-solid fa-pen" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="px-1 py-1.5">
      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:flex-wrap sm:gap-4">
        <div className="min-w-0">
          <h1
            className="mb-0 text-[1.15rem] font-extrabold leading-tight tracking-[-0.5px] text-slate-900 sm:mb-0.5 sm:text-[1.45rem] md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Directorio de Vehículos
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Control de placas, propietarios e historial técnico por vehículo
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-plus" />
          <span>Nuevo Vehículo</span>
        </button>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={vehiculosFiltrados}
          columns={columns}
          exportTitle="vehiculos_taller"
          searchPlaceholder="Buscar por placa, marca o propietario..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Tipo de Vehículo
                </label>
                <select
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="Automóvil / Sedán">Automóvil / Sedán</option>
                  <option value="SUV / Crossover">SUV / Crossover</option>
                  <option value="Camioneta / Pick-up">Camioneta / Pick-up</option>
                  <option value="Hatchback">Hatchback</option>
                  <option value="Motocicleta">Motocicleta</option>
                  <option value="Van / Miniván">Van / Miniván</option>
                  <option value="Camión / Comercial">Camión / Comercial</option>
                </select>
              </div>
              {filtroTipo && (
                <button
                  type="button"
                  onClick={() => setFiltroTipo("")}
                  className="col-span-2 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:w-auto"
                >
                  <i className="fa-solid fa-xmark mr-1" /> Limpiar
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* Modal Crear / Editar Vehículo */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Editar Vehículo" : "Registrar Nuevo Vehículo"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Propietario (Cliente) *
            </label>
            <SearchSelect
              options={clientes}
              value={clienteId}
              onChange={setClienteId}
              placeholder="-- Seleccionar Cliente --"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Placa *
              </label>
              <input
                type="text"
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                placeholder="Ej: ABC-123"
                required
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-bold uppercase text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Tipo *
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              >
                <option value="Automóvil / Sedán">Automóvil / Sedán</option>
                <option value="SUV / Crossover">SUV / Crossover</option>
                <option value="Camioneta / Pick-up">Camioneta / Pick-up</option>
                <option value="Hatchback">Hatchback</option>
                <option value="Motocicleta">Motocicleta</option>
                <option value="Van / Miniván">Van / Miniván</option>
                <option value="Camión / Comercial">Camión / Comercial</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Marca *
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: Toyota"
                required
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Modelo
              </label>
              <input
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej: Corolla"
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Año
              </label>
              <input
                type="number"
                value={anio}
                onChange={(e) => setAnio(e.target.value)}
                placeholder="Ej: 2020"
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
                Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ej: Blanco"
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[0.82rem] font-semibold text-slate-600">
              N° VIN / Chasis
            </label>
            <input
              type="text"
              value={vinChasis}
              onChange={(e) => setVinChasis(e.target.value.toUpperCase())}
              placeholder="Opcional"
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm uppercase text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-5 py-2 text-sm font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] disabled:opacity-70"
            >
              <i className="fa-solid fa-floppy-disk" />
              <span>{loading ? "Guardando..." : "Guardar Vehículo"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Historial por Placa */}
      <Modal
        open={Boolean(historialVehiculo)}
        onClose={() => setHistorialVehiculo(null)}
        title={
          historialVehiculo
            ? `Historial: ${historialVehiculo.placa} — ${historialVehiculo.marca} ${historialVehiculo.modelo}`
            : "Historial"
        }
        size="xl"
      >
        {historialVehiculo && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
              <div>
                <span className="text-xs text-slate-500">Propietario: </span>
                <strong className="text-slate-900">
                  {historialVehiculo.cliente_nombre}
                </strong>
              </div>
              <div className="text-xs text-slate-500">
                {historialVehiculo.tipo}
                {historialVehiculo.anio ? ` · ${historialVehiculo.anio}` : ""}
                {historialVehiculo.color ? ` · ${historialVehiculo.color}` : ""}
              </div>
            </div>

            {historialVehiculo.ordenes.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                Este vehículo aún no tiene órdenes de servicio registradas.
              </p>
            ) : (() => {
              const totalHistorial = historialVehiculo.ordenes.length;
              const totalPagesHist = Math.max(
                1,
                Math.ceil(totalHistorial / HISTORIAL_PAGE_SIZE)
              );
              const currentPageHist = Math.min(historialPage, totalPagesHist);
              const startIdx = (currentPageHist - 1) * HISTORIAL_PAGE_SIZE;
              const paginatedOrdenes = historialVehiculo.ordenes.slice(
                startIdx,
                startIdx + HISTORIAL_PAGE_SIZE
              );

              return (
                <>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                        <tr className="whitespace-nowrap md:whitespace-normal">
                          <th className="px-4 py-2.5">Orden</th>
                          <th className="px-4 py-2.5">Fecha</th>
                          <th className="px-4 py-2.5">Km</th>
                          <th className="px-4 py-2.5">Falla / Trabajo</th>
                          <th className="px-4 py-2.5">Estado</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                          <th className="px-4 py-2.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedOrdenes.map((o) => (
                          <tr
                            key={o.id}
                            className="whitespace-nowrap hover:bg-slate-50 md:whitespace-normal"
                          >
                            <td className="px-4 py-2.5 font-mono font-bold">
                              ORD-{String(o.id).padStart(4, "0")}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-slate-500">
                              {new Date(o.fecha_recepcion).toLocaleDateString("es-PE")}
                            </td>
                            <td className="px-4 py-2.5 text-xs">
                              {o.kilometraje ? `${o.kilometraje.toLocaleString()} km` : "—"}
                            </td>
                            <td className="max-w-[240px] truncate px-4 py-2.5 text-xs text-slate-700">
                              {o.falla_reportada}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  ESTADO_BADGE[o.estado] ?? "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {ESTADO_LABEL[o.estado] ?? o.estado}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold">
                              {simboloMoneda}
                              {o.total.toFixed(2)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <Link
                                href={`/ordenes/detalle?id=${o.id}`}
                                className="rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-600 no-underline hover:bg-blue-50"
                              >
                                Ver
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Mostrando {startIdx + 1} a{" "}
                      {Math.min(startIdx + HISTORIAL_PAGE_SIZE, totalHistorial)} de{" "}
                      {totalHistorial} registros
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={currentPageHist <= 1}
                        onClick={() =>
                          setHistorialPage((p) => Math.max(1, p - 1))
                        }
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Anterior
                      </button>
                      <span className="px-2 font-medium text-slate-700">
                        {currentPageHist} / {totalPagesHist}
                      </span>
                      <button
                        type="button"
                        disabled={currentPageHist >= totalPagesHist}
                        onClick={() =>
                          setHistorialPage((p) =>
                            Math.min(totalPagesHist, p + 1)
                          )
                        }
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Siguiente
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </Modal>
    </div>
  );
}
