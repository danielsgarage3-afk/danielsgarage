"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import SearchSelect, { type SelectOption } from "@/components/ui/SearchSelect";
import { isWithinDateRange } from "@/lib/dateFilter";
import {
  confirmarAccion,
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";
import { canTransitionOrden, isFinalOrdenEstado } from "@/lib/ordenEstados";

export interface OrdenRow extends Record<string, unknown> {
  id: number;
  cliente_nombre: string;
  cliente_telefono: string;
  placa: string;
  equipo_tipo: string;
  equipo_marca: string;
  equipo_modelo: string;
  falla_reportada: string;
  fecha_recepcion: string;
  estado: string;
  total: number;
}

export interface VehiculoOption {
  id: number;
  cliente_id: number;
  placa: string;
  tipo: string;
  marca: string;
  modelo: string;
}

interface OrdenesClientProps {
  ordenes: OrdenRow[];
  clientes: SelectOption[];
  vehiculos: VehiculoOption[];
  nombreSistema: string;
  simboloMoneda: string;
}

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

export default function OrdenesClient({
  ordenes,
  clientes,
  vehiculos,
  nombreSistema,
  simboloMoneda,
}: OrdenesClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [openStatusMenu, setOpenStatusMenu] = useState<{
    id: number;
    top: number;
    right: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openStatusMenu) return;
    const close = () => setOpenStatusMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openStatusMenu]);

  const [clienteId, setClienteId] = useState("");
  const [vehiculoId, setVehiculoId] = useState<number | "nuevo" | "">("");
  const [buscarPlaca, setBuscarPlaca] = useState("");

  const [placa, setPlaca] = useState("");
  const [equipoTipo, setEquipoTipo] = useState("Automóvil / Sedán");
  const [equipoMarca, setEquipoMarca] = useState("");
  const [equipoModelo, setEquipoModelo] = useState("");
  const [anio, setAnio] = useState("");
  const [color, setColor] = useState("");
  const [kilometraje, setKilometraje] = useState("");
  const [combustible, setCombustible] = useState("1/2");
  const [vinChasis, setVinChasis] = useState("");
  const [fallaReportada, setFallaReportada] = useState("");
  const [fechaPromesa, setFechaPromesa] = useState("");
  const [loading, setLoading] = useState(false);

  const [filtroEstado, setFiltroEstado] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const ordenesFiltradas = useMemo(
    () =>
      ordenes.filter((o) => {
        if (filtroEstado && o.estado !== filtroEstado) return false;
        return isWithinDateRange(o.fecha_recepcion, fechaDesde, fechaHasta);
      }),
    [ordenes, filtroEstado, fechaDesde, fechaHasta]
  );

  const vehiculosDelCliente = useMemo(
    () =>
      clienteId
        ? vehiculos.filter((v) => v.cliente_id === Number(clienteId))
        : [],
    [vehiculos, clienteId]
  );

  const handleBuscarPlacaChange = (val: string) => {
    const clean = val.toUpperCase();
    setBuscarPlaca(clean);
    const match = vehiculos.find((v) => v.placa.toUpperCase() === clean.trim());
    if (match) {
      setClienteId(String(match.cliente_id));
      setVehiculoId(match.id);
    }
  };

  const handleClienteChange = (newClienteId: string) => {
    setClienteId(newClienteId);
    const delCliente = vehiculos.filter(
      (v) => v.cliente_id === Number(newClienteId)
    );
    if (delCliente.length > 0) {
      setVehiculoId(delCliente[0].id);
    } else {
      setVehiculoId("nuevo");
    }
  };

  const resetModal = () => {
    setClienteId("");
    setVehiculoId("");
    setBuscarPlaca("");
    setPlaca("");
    setEquipoMarca("");
    setEquipoModelo("");
    setAnio("");
    setColor("");
    setKilometraje("");
    setVinChasis("");
    setFallaReportada("");
    setFechaPromesa("");
  };

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId) {
      alertaError("Selecciona un cliente.");
      return;
    }
    setLoading(true);
    try {
      const usandoExistente =
        typeof vehiculoId === "number" && vehiculoId > 0;
      const res = await fetch("/api/ordenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_id: Number(clienteId),
          ...(usandoExistente
            ? { vehiculo_id: vehiculoId }
            : {
                placa,
                equipo_tipo: equipoTipo,
                equipo_marca: equipoMarca,
                equipo_modelo: equipoModelo,
                anio,
                color,
                vin_chasis: vinChasis,
              }),
          kilometraje,
          nivel_combustible: combustible,
          falla_reportada: fallaReportada,
          fecha_promesa: fechaPromesa || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al crear orden.");
      } else {
        setModalOpen(false);
        resetModal();
        alertaExito("Orden generada exitosamente.");
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const cambiarEstado = async (id: number, nuevoEstado: string) => {
    setOpenStatusMenu(null);
    if (nuevoEstado === "cancelado") {
      const ok = await confirmarAccion({
        titulo: "¿Anular esta orden?",
        texto: "Si tiene repuestos agregados, se devolverán automáticamente al inventario.",
        textoConfirmar: "Sí, anular orden",
        peligro: true,
      });
      if (!ok) return;
    } else {
      const etiquetas: Record<string, string> = {
        pendiente: "Pendiente",
        diagnostico: "En Diagnóstico",
        reparado: "Reparado",
        entregado: "Entregado",
      };
      const label = etiquetas[nuevoEstado] ?? nuevoEstado;
      const ok = await confirmarAccion({
        titulo: `¿Cambiar estado a ${label}?`,
        texto:
          nuevoEstado === "entregado"
            ? "Al entregar la orden se bloqueará la edición de diagnóstico y repuestos."
            : `La orden pasará al estado "${label}".`,
        textoConfirmar: "Sí, cambiar",
        peligro: false,
      });
      if (!ok) return;
    }
    mostrarCargando(
      nuevoEstado === "cancelado" ? "Anulando orden..." : "Actualizando estado...",
      "Guardando cambios en la orden."
    );
    try {
      const res = await fetch("/api/ordenes/estado", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, nuevo_estado: nuevoEstado }),
      });
      const data = await res.json();
      if (res.ok) {
        alertaExito(
          nuevoEstado === "cancelado"
            ? "Orden anulada correctamente."
            : "Estado de la orden actualizado correctamente."
        );
        router.refresh();
      } else {
        alertaError(data.error || "No se pudo actualizar el estado.");
      }
    } catch {
      alertaError("Error de conexión al actualizar el estado.");
    }
  };

  const descargarPdf = async (id: number) => {
    const ticket = `ORD-${String(id).padStart(4, "0")}`;
    mostrarCargando("Generando PDF...", `Descargando ${ticket}.pdf`);
    try {
      const res = await fetch(`/api/ordenes/pdf?id=${id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alertaError(data.error || "No se pudo generar el PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${ticket}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      cerrarCargando();
      alertaExito(`PDF ${ticket}.pdf descargado.`);
    } catch {
      alertaError("Error de conexión al descargar el PDF.");
    }
  };

  const columns: ColumnDef<OrdenRow>[] = [
    {
      key: "id",
      header: "# Ticket",
      exportValue: (o) => `ORD-${String(o.id).padStart(4, "0")}`,
      render: (o) => (
        <strong className="font-mono text-slate-900">
          ORD-{String(o.id).padStart(4, "0")}
        </strong>
      ),
    },
    {
      key: "cliente_nombre",
      header: "Cliente",
      exportValue: (o) => o.cliente_nombre,
      render: (o) => (
        <div>
          <div className="font-semibold text-slate-900">{o.cliente_nombre}</div>
          <small className="text-xs text-slate-500">
            <i className="fa-solid fa-phone mr-1 opacity-75" />
            {o.cliente_telefono || "—"}
          </small>
        </div>
      ),
    },
    {
      key: "placa",
      header: "Vehículo / Placa",
      exportValue: (o) => `${o.placa} ${o.equipo_marca} ${o.equipo_modelo}`,
      render: (o) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded border border-slate-600 bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-white">
              <i className="fa-solid fa-car mr-1.5 text-amber-400" />
              {o.placa || "S/P"}
            </span>
            <span className="font-semibold text-slate-900">
              {o.equipo_marca} {o.equipo_modelo}
            </span>
          </div>
          <small className="mt-1 block max-w-[280px] truncate text-xs text-slate-500">
            <i className="fa-solid fa-wrench mr-1 opacity-75" />
            {o.falla_reportada}
          </small>
        </div>
      ),
    },
    {
      key: "fecha_recepcion",
      header: "Fecha Ingreso",
      exportValue: (o) => new Date(o.fecha_recepcion).toLocaleString("es-PE"),
      render: (o) => (
        <span className="text-slate-500">
          {new Date(o.fecha_recepcion).toLocaleString("es-PE")}
        </span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      exportValue: (o) => (o.estado === "cancelado" ? "Anulada" : o.estado),
      render: (o) => (
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${
            ESTADO_BADGE[o.estado] ?? "bg-slate-100 text-slate-700"
          }`}
        >
          {o.estado === "cancelado" ? "Anulada" : o.estado}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      sortable: false,
      className: "text-right",
      render: (o) => {
        const finalizada = isFinalOrdenEstado(o.estado);
        return (
          <div className="relative inline-flex items-center justify-end gap-1.5">
            {!finalizada ? (
              <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => {
                    if (openStatusMenu?.id === o.id) {
                      setOpenStatusMenu(null);
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    const spaceBelow = window.innerHeight - rect.bottom;
                    const openUp = spaceBelow < 220 && rect.top > 220;
                    setOpenStatusMenu({
                      id: o.id,
                      top: openUp ? rect.top - 6 : rect.bottom + 6,
                      right: window.innerWidth - rect.right,
                      openUp,
                    });
                  }}
                  className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 px-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:from-slate-50 hover:to-slate-100"
                >
                  Estado <i className="fa-solid fa-chevron-down ml-1.5 text-[10px] text-slate-400" />
                </button>
                {openStatusMenu?.id === o.id &&
                  typeof document !== "undefined" &&
                  createPortal(
                    <div
                      onMouseDown={(e) => e.stopPropagation()}
                      style={{
                        position: "fixed",
                        top: openStatusMenu.openUp ? undefined : openStatusMenu.top,
                        bottom: openStatusMenu.openUp
                          ? window.innerHeight - openStatusMenu.top
                          : undefined,
                        right: openStatusMenu.right,
                        zIndex: 9999,
                      }}
                      className="w-44 rounded-xl border border-slate-200/80 bg-white p-1.5 text-left text-xs shadow-xl"
                    >
                      {canTransitionOrden(o.estado, "pendiente") && (
                        <button
                          type="button"
                          onClick={() => cambiarEstado(o.id, "pendiente")}
                          className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                        >
                          Pendiente
                        </button>
                      )}
                      {canTransitionOrden(o.estado, "diagnostico") && (
                        <button
                          type="button"
                          onClick={() => cambiarEstado(o.id, "diagnostico")}
                          className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                        >
                          En Diagnóstico
                        </button>
                      )}
                      {canTransitionOrden(o.estado, "reparado") && (
                        <button
                          type="button"
                          onClick={() => cambiarEstado(o.id, "reparado")}
                          className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                        >
                          Reparado
                        </button>
                      )}
                      {canTransitionOrden(o.estado, "entregado") && (
                        <>
                          <hr className="my-1 border-slate-100" />
                          <button
                            type="button"
                            onClick={() => cambiarEstado(o.id, "entregado")}
                            className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left font-semibold text-emerald-600 hover:bg-emerald-50"
                          >
                            <i className="fa-solid fa-circle-check mr-1" /> Entregar
                          </button>
                        </>
                      )}
                      {canTransitionOrden(o.estado, "cancelado") && (
                        <>
                          <hr className="my-1 border-slate-100" />
                          <button
                            type="button"
                            onClick={() => cambiarEstado(o.id, "cancelado")}
                            className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left font-semibold text-red-600 hover:bg-red-50"
                          >
                            <i className="fa-solid fa-ban mr-1" /> Anular Orden
                          </button>
                        </>
                      )}
                    </div>,
                    document.body
                  )}
              </div>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200/70 bg-slate-100/80 px-2.5 text-[11px] font-semibold text-slate-500">
                <i className="fa-solid fa-lock text-[10px]" /> Cerrada
              </span>
            )}

            <button
              type="button"
              onClick={() => descargarPdf(o.id)}
              title="Descargar PDF de esta orden"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200/90 bg-gradient-to-b from-white to-rose-50/80 text-[13px] text-rose-600 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-rose-300 hover:from-rose-50 hover:to-rose-100 hover:shadow-xs active:translate-y-0"
            >
              <i className="fa-solid fa-file-pdf" />
            </button>

            <Link
              href={`/ordenes/detalle?id=${o.id}`}
              title="Ver Detalle"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200/90 bg-gradient-to-b from-white to-blue-50/80 text-[13px] text-blue-600 no-underline shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:from-blue-50 hover:to-blue-100 hover:shadow-xs active:translate-y-0"
            >
              <i className="fa-solid fa-eye" />
            </Link>
          </div>
        );
      },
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
            Órdenes de Servicio
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Control y trazabilidad de ingresos, diagnósticos y reparaciones
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-plus" />
          <span>Nueva Orden</span>
        </button>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={ordenesFiltradas}
          columns={columns}
          exportTitle="ordenes_servicio"
          pdfTitle="Reporte de Órdenes de Servicio"
          pdfSubtitle="Control y trazabilidad de ingresos, diagnósticos, reparaciones y facturación"
          pdfOrganization={nombreSistema}
          pdfColumns={[
            {
              header: "# Ticket",
              value: (o) => `ORD-${String(o.id).padStart(4, "0")}`,
              align: "center",
              width: 24,
            },
            {
              header: "Cliente",
              value: (o) =>
                o.cliente_telefono
                  ? `${o.cliente_nombre}\nTel: ${o.cliente_telefono}`
                  : o.cliente_nombre,
              width: 48,
            },
            {
              header: "Vehículo / Placa",
              value: (o) =>
                `${o.placa} · ${[o.equipo_marca, o.equipo_modelo].filter(Boolean).join(" ") || o.equipo_tipo}`,
              width: 48,
            },
            {
              header: "Falla Reportada",
              value: (o) => o.falla_reportada || "—",
            },
            {
              header: "Fecha Ingreso",
              value: (o) => new Date(o.fecha_recepcion).toLocaleString("es-PE"),
              width: 36,
            },
            {
              header: "Estado",
              value: (o) => ESTADO_LABEL[o.estado] ?? o.estado,
              align: "center",
              width: 28,
            },
            {
              header: "Total",
              value: (o) => `${simboloMoneda}${Number(o.total ?? 0).toFixed(2)}`,
              align: "right",
              width: 24,
            },
          ]}
          pdfSummary={(rows) => {
            const enProceso = rows.filter(
              (r) =>
                r.estado === "pendiente" ||
                r.estado === "diagnostico" ||
                r.estado === "reparado"
            ).length;
            const entregadas = rows.filter(
              (r) => r.estado === "entregado"
            ).length;
            const anuladas = rows.filter(
              (r) => r.estado === "cancelado"
            ).length;
            const montoTotal = rows
              .filter((r) => r.estado !== "cancelado")
              .reduce((acc, r) => acc + Number(r.total ?? 0), 0);

            return [
              {
                label: "Total Órdenes",
                value: String(rows.length),
                accent: "dark",
              },
              {
                label: "En Proceso",
                value: String(enProceso),
                accent: "blue",
              },
              {
                label: "Entregadas",
                value: String(entregadas),
                accent: "emerald",
              },
              {
                label: "Anuladas",
                value: String(anuladas),
                accent: "rose",
              },
              {
                label: "Total Facturado",
                value: `${simboloMoneda}${montoTotal.toFixed(2)}`,
                accent: "orange",
              },
            ];
          }}
          searchPlaceholder="Buscar por ticket, cliente o placa..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Estado
                </label>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="diagnostico">En Diagnóstico</option>
                  <option value="reparado">Reparado</option>
                  <option value="entregado">Entregado</option>
                  <option value="cancelado">Anulada</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Desde
                </label>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Hasta
                </label>
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                />
              </div>
              {(filtroEstado || fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroEstado("");
                    setFechaDesde("");
                    setFechaHasta("");
                  }}
                  className="col-span-2 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:w-auto"
                >
                  <i className="fa-solid fa-xmark mr-1" /> Limpiar
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* Modal Nueva Orden Inteligente (Por Placa o Por Cliente) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nueva Orden de Servicio"
        size="lg"
      >
        <form onSubmit={handleCrear} className="space-y-5">
          {/* Búsqueda rápida por placa */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-amber-800">
              <i className="fa-solid fa-magnifying-glass mr-1.5" />
              Búsqueda Rápida por Placa (Opcional)
            </label>
            <input
              type="text"
              value={buscarPlaca}
              onChange={(e) => handleBuscarPlacaChange(e.target.value)}
              placeholder="Escribe la placa (ej: PBA-4521) para autocompletar carro y dueño..."
              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-sm font-bold uppercase text-slate-900 outline-none focus:border-[#ff5500]"
            />
          </div>

          {/* Paso 1: Cliente */}
          <div>
            <div className="mb-2 border-b border-slate-100 pb-1 text-xs font-bold uppercase tracking-wider text-[#ff5500]">
              1. Cliente Propietario
            </div>
            <SearchSelect
              options={clientes}
              value={clienteId}
              onChange={handleClienteChange}
              placeholder="-- Buscar y Seleccionar Cliente --"
            />
          </div>

          {/* Paso 2: Selección de Vehículo del Cliente o Nuevo */}
          {clienteId && (
            <div>
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#ff5500]">
                  2. Vehículo del Cliente
                </span>
                {vehiculosDelCliente.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setVehiculoId("nuevo")}
                    className="cursor-pointer text-xs font-bold text-blue-600 hover:underline"
                  >
                    + Registrar otro vehículo
                  </button>
                )}
              </div>

              {vehiculosDelCliente.length > 0 && (
                <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {vehiculosDelCliente.map((v) => {
                    const selected = vehiculoId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVehiculoId(v.id)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border-2 p-3 text-left transition ${
                          selected
                            ? "border-[#ff5500] bg-orange-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <div className="font-mono text-xs font-extrabold text-slate-900">
                            {v.placa}
                          </div>
                          <div className="text-sm font-semibold text-slate-800">
                            {v.marca} {v.modelo}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {v.tipo}
                          </div>
                        </div>
                        {selected && (
                          <i className="fa-solid fa-circle-check text-lg text-[#ff5500]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {(vehiculoId === "nuevo" || vehiculosDelCliente.length === 0) && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Placa *
                    </label>
                    <input
                      type="text"
                      value={placa}
                      onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                      placeholder="Ej: ABC-123"
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-bold uppercase outline-none focus:border-[#ff6a00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Tipo *
                    </label>
                    <select
                      value={equipoTipo}
                      onChange={(e) => setEquipoTipo(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#ff6a00]"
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
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Marca *
                    </label>
                    <input
                      type="text"
                      value={equipoMarca}
                      onChange={(e) => setEquipoMarca(e.target.value)}
                      placeholder="Ej: Toyota, Nissan"
                      required
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#ff6a00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Modelo
                    </label>
                    <input
                      type="text"
                      value={equipoModelo}
                      onChange={(e) => setEquipoModelo(e.target.value)}
                      placeholder="Ej: Hilux, Corolla"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#ff6a00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Año
                    </label>
                    <input
                      type="number"
                      value={anio}
                      onChange={(e) => setAnio(e.target.value)}
                      placeholder="Ej: 2020"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#ff6a00]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Color
                    </label>
                    <input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      placeholder="Ej: Blanco"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#ff6a00]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Paso 3: Datos de esta visita */}
          <div>
            <div className="mb-2 border-b border-slate-100 pb-1 text-xs font-bold uppercase tracking-wider text-[#ff5500]">
              3. Datos de Ingreso y Falla
            </div>
            <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Kilometraje Actual
                </label>
                <input
                  type="number"
                  value={kilometraje}
                  onChange={(e) => setKilometraje(e.target.value)}
                  placeholder="Ej: 85400"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#ff6a00] focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nivel de Combustible
                </label>
                <select
                  value={combustible}
                  onChange={(e) => setCombustible(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#ff6a00] focus:bg-white"
                >
                  <option value="Reserva">Reserva</option>
                  <option value="1/4">1/4 de Tanque</option>
                  <option value="1/2">1/2 de Tanque</option>
                  <option value="3/4">3/4 de Tanque</option>
                  <option value="Lleno">Tanque Lleno</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Fecha Promesa
                </label>
                <input
                  type="date"
                  value={fechaPromesa}
                  onChange={(e) => setFechaPromesa(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#ff6a00] focus:bg-white"
                />
              </div>
            </div>

            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Falla Reportada por el Cliente *
            </label>
            <textarea
              rows={3}
              value={fallaReportada}
              onChange={(e) => setFallaReportada(e.target.value)}
              placeholder="Describe los síntomas, fallas o requerimientos del servicio..."
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#ff6a00] focus:bg-white"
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
              <span>{loading ? "Guardando..." : "Generar Orden"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
