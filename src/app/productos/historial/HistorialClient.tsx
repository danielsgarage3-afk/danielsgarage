"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import { isWithinDateRange } from "@/lib/dateFilter";

export interface KardexRow extends Record<string, unknown> {
  id: number;
  fecha: string;
  tipo: string;
  cantidad: number;
  stock_actual: number;
  motivo: string;
  usuario_nombre: string;
}

interface HistorialClientProps {
  producto: {
    id: number;
    codigo: string;
    nombre: string;
    stock: number;
  };
  movimientos: KardexRow[];
}

export default function HistorialClient({
  producto,
  movimientos,
}: HistorialClientProps) {
  const [filtroTipo, setFiltroTipo] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const movimientosFiltrados = useMemo(
    () =>
      movimientos.filter((m) => {
        if (filtroTipo && m.tipo !== filtroTipo) return false;
        return isWithinDateRange(m.fecha, fechaDesde, fechaHasta);
      }),
    [movimientos, filtroTipo, fechaDesde, fechaHasta]
  );
  const columns: ColumnDef<KardexRow>[] = [
    {
      key: "fecha",
      header: "Fecha",
      exportValue: (m) => new Date(m.fecha).toLocaleString("es-PE"),
      render: (m) => new Date(m.fecha).toLocaleString("es-PE"),
    },
    {
      key: "tipo",
      header: "Tipo Movimiento",
      exportValue: (m) => m.tipo.toUpperCase(),
      render: (m) =>
        m.tipo === "entrada" ? (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
            <i className="fa-solid fa-arrow-up" /> ENTRADA
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded border border-red-500 bg-red-500/10 px-2.5 py-0.5 text-xs font-bold text-red-700">
            <i className="fa-solid fa-arrow-down" /> SALIDA
          </span>
        ),
    },
    {
      key: "cantidad",
      header: "Cantidad",
      exportValue: (m) => m.cantidad,
      render: (m) => <span className="font-bold">{m.cantidad}</span>,
    },
    {
      key: "stock_actual",
      header: "Stock Resultante",
      exportValue: (m) => m.stock_actual,
    },
    {
      key: "motivo",
      header: "Motivo",
      exportValue: (m) => m.motivo,
    },
    {
      key: "usuario_nombre",
      header: "Usuario",
      exportValue: (m) => m.usuario_nombre,
      render: (m) => (
        <span className="text-xs text-slate-500">{m.usuario_nombre}</span>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="m-0 text-2xl font-bold text-slate-900">
            Kardex: {producto.nombre}
          </h1>
          <p className="mb-0 mt-1 text-sm text-slate-500">
            Código: {producto.codigo} | Stock Actual:{" "}
            <strong className="text-slate-800">{producto.stock}</strong>
          </p>
        </div>
        <Link
          href="/productos"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
        >
          <i className="fa-solid fa-arrow-left" /> Volver al Inventario
        </Link>
      </div>

      <div className="taller-card p-6">
        <DataTable
          data={movimientosFiltrados}
          columns={columns}
          exportTitle={`kardex_${producto.codigo}`}
          searchPlaceholder="Buscar movimiento..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Tipo de Movimiento
                </label>
                <select
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="entrada">Entradas</option>
                  <option value="salida">Salidas</option>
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
              {(filtroTipo || fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipo("");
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
    </div>
  );
}
