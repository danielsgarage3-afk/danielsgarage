"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import { isWithinDateRange } from "@/lib/dateFilter";
import {
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

export interface VentaRow extends Record<string, unknown> {
  id: number;
  fecha: string;
  cliente_nombre: string | null;
  total: number;
  estado: string;
  motivo_anulacion: string | null;
}

interface VentasClientProps {
  ventas: VentaRow[];
  simboloMoneda: string;
  savedId?: string;
  userRole: "admin" | "tecnico" | "vendedor";
}

export default function VentasClient({
  ventas,
  simboloMoneda,
  savedId,
  userRole,
}: VentasClientProps) {
  const router = useRouter();
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [tipoCliente, setTipoCliente] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");

  const ventasFiltradas = useMemo(
    () =>
      ventas.filter((v) => {
        if (tipoCliente === "registrado" && !v.cliente_nombre) return false;
        if (tipoCliente === "publico" && v.cliente_nombre) return false;
        if (filtroEstado && v.estado !== filtroEstado) return false;
        return isWithinDateRange(v.fecha, fechaDesde, fechaHasta);
      }),
    [ventas, tipoCliente, filtroEstado, fechaDesde, fechaHasta]
  );

  const totalFiltrado = useMemo(
    () =>
      ventasFiltradas
        .filter((v) => v.estado !== "anulada")
        .reduce((acc, v) => acc + v.total, 0),
    [ventasFiltradas]
  );

  const anularVenta = async (id: number) => {
    const ticket = `#${String(id).padStart(6, "0")}`;
    const result = await Swal.fire({
      title: `¿Anular Venta ${ticket}?`,
      text: "Se devolverán automáticamente los productos al stock (con registro en Kardex) y esta venta dejará de sumar en los ingresos.",
      icon: "warning",
      input: "text",
      inputPlaceholder: "Motivo de anulación (ej. Error de cobro, devolución)",
      showCancelButton: true,
      confirmButtonText: "Sí, Anular Venta",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      inputValidator: (val) => {
        if (!val || val.trim().length < 3) {
          return "Ingresa un motivo de al menos 3 caracteres.";
        }
        return null;
      },
    });

    if (!result.isConfirmed || !result.value) return;

    mostrarCargando("Anulando venta...", "Devolviendo stock al inventario y registrando Kardex.");
    try {
      const res = await fetch("/api/ventas/anular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, motivo: result.value }),
      });
      const data = await res.json().catch(() => ({}));
      cerrarCargando();
      if (!res.ok) {
        alertaError(data.error || "No se pudo anular la venta.");
        return;
      }
      await alertaExito(`Venta ${ticket} anulada y stock devuelto al inventario.`);
      router.refresh();
    } catch {
      cerrarCargando();
      alertaError("Error de conexión al anular la venta.");
    }
  };

  const descargarComprobantePdf = async (id: number) => {
    const ticket = `VENTA-${String(id).padStart(6, "0")}`;
    mostrarCargando("Generando comprobante...", `Descargando ${ticket}.pdf`);
    try {
      const res = await fetch(`/api/ventas/pdf?id=${id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alertaError(data.error || "No se pudo generar el comprobante PDF.");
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
      alertaExito(`Comprobante ${ticket}.pdf descargado.`);
    } catch {
      alertaError("Error de conexión al descargar el comprobante.");
    }
  };
  const columns: ColumnDef<VentaRow>[] = [
    {
      key: "id",
      header: "# Ticket",
      exportValue: (v) => `#${String(v.id).padStart(6, "0")}`,
      render: (v) => (
        <strong className="font-mono text-slate-900">
          #{String(v.id).padStart(6, "0")}
        </strong>
      ),
    },
    {
      key: "fecha",
      header: "Fecha y Hora",
      exportValue: (v) => new Date(v.fecha).toLocaleString("es-PE"),
      render: (v) => (
        <span className="text-slate-500">
          <i className="fa-regular fa-clock mr-1.5 opacity-75" />
          {new Date(v.fecha).toLocaleString("es-PE")}
        </span>
      ),
    },
    {
      key: "cliente_nombre",
      header: "Cliente",
      exportValue: (v) => v.cliente_nombre || "Público General",
      render: (v) => {
        const isPublic = !v.cliente_nombre;
        const name = v.cliente_nombre || "Público General";
        return (
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                isPublic
                  ? "bg-slate-100 text-slate-500"
                  : "bg-gradient-to-br from-[#ff5500] to-[#ff7700] text-white"
              }`}
            >
              {isPublic ? (
                <i className="fa-solid fa-user" />
              ) : (
                name.slice(0, 2).toUpperCase()
              )}
            </div>
            <span className="font-semibold text-slate-900">{name}</span>
          </div>
        );
      },
    },
    {
      key: "estado",
      header: "Estado",
      exportValue: (v) => (v.estado === "anulada" ? "Anulada" : "Completada"),
      render: (v) =>
        v.estado === "anulada" ? (
          <span
            title={v.motivo_anulacion || "Venta anulada"}
            className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700"
          >
            <i className="fa-solid fa-ban text-[10px]" />
            Anulada
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            <i className="fa-solid fa-check text-[10px]" />
            Completada
          </span>
        ),
    },
    {
      key: "total",
      header: "Importe Total",
      exportValue: (v) => v.total.toFixed(2),
      render: (v) => (
        <span
          className={`font-mono font-bold ${
            v.estado === "anulada"
              ? "text-slate-400 line-through"
              : "text-emerald-600"
          }`}
        >
          {simboloMoneda} {v.total.toFixed(2)}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Comprobante",
      sortable: false,
      className: "text-right",
      render: (v) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          {userRole === "admin" && v.estado !== "anulada" && (
            <button
              type="button"
              onClick={() => anularVenta(v.id)}
              title="Anular venta y devolver stock al inventario"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-600 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50 hover:shadow-xs"
            >
              <i className="fa-solid fa-ban" />
              <span>Anular</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => descargarComprobantePdf(v.id)}
            title="Descargar Nota de Venta en PDF (A4)"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200/90 bg-gradient-to-b from-white to-rose-50/80 px-2.5 text-xs font-semibold text-rose-600 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-rose-300 hover:from-rose-50 hover:to-rose-100 hover:shadow-xs"
          >
            <i className="fa-solid fa-file-pdf" />
            <span>PDF</span>
          </button>
          <Link
            href={`/ventas/imprimir?id=${v.id}`}
            target="_blank"
            title="Imprimir Ticket térmico (80mm)"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 px-2.5 text-xs font-semibold text-slate-600 no-underline shadow-2xs transition-all hover:border-slate-300 hover:from-slate-50 hover:to-slate-100"
          >
            <i className="fa-solid fa-receipt" />
            <span>Ticket</span>
          </Link>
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
            Historial de Ventas
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Registro de transacciones, tickets emitidos y cobros en punto de venta
          </p>
        </div>

        <Link
          href="/ventas/crear"
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white no-underline shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-cart-plus" />
          <span>Nueva Venta (POS)</span>
        </Link>
      </div>

      {savedId && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 shadow-sm">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-circle-check" />
            <span>Venta registrada exitosamente en el sistema.</span>
          </div>
          <Link
            href={`/ventas/imprimir?id=${savedId}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-700 no-underline shadow-sm hover:bg-emerald-100"
          >
            <i className="fa-solid fa-print" /> Imprimir Ticket PDF
          </Link>
        </div>
      )}

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={ventasFiltradas}
          columns={columns}
          exportTitle="ventas_taller"
          searchPlaceholder="Buscar por ticket o cliente..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2.5">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Estado
                </label>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todas</option>
                  <option value="completada">Completadas</option>
                  <option value="anulada">Anuladas</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Tipo de Cliente
                </label>
                <select
                  value={tipoCliente}
                  onChange={(e) => setTipoCliente(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="registrado">Cliente Registrado</option>
                  <option value="publico">Público General</option>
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
              {(tipoCliente || filtroEstado || fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => {
                    setTipoCliente("");
                    setFiltroEstado("");
                    setFechaDesde("");
                    setFechaHasta("");
                  }}
                  className="col-span-2 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:w-auto"
                >
                  <i className="fa-solid fa-xmark mr-1" /> Limpiar
                </button>
              )}
              <div className="col-span-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-center text-xs font-bold text-emerald-700 sm:col-span-1 sm:text-left">
                Total ({ventasFiltradas.length}): {simboloMoneda}{" "}
                {totalFiltrado.toFixed(2)}
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}
