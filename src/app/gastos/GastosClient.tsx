"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import { isWithinDateRange } from "@/lib/dateFilter";
import {
  confirmarAccion,
  mostrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

export interface GastoRow extends Record<string, unknown> {
  id: number;
  fecha: string;
  descripcion: string;
  categoria: string;
  usuario_nombre: string;
  monto: number;
}

interface GastosClientProps {
  gastos: GastoRow[];
  simboloMoneda: string;
}

const CATEGORIAS_GASTO = [
  {
    value: "Servicios",
    label: "Servicios (Luz, Agua, Internet, Teléfono)",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    value: "Alquiler",
    label: "Alquiler del Local",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    value: "Sueldos",
    label: "Sueldos / Adelantos / Comisiones",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "Repuestos",
    label: "Compra de Repuestos (Terceros)",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
  },
  {
    value: "Insumos",
    label: "Insumos Consumibles",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    value: "Herramientas",
    label: "Herramientas y Equipos",
    badge: "bg-cyan-50 text-cyan-800 border-cyan-200",
  },
  {
    value: "Mantenimiento",
    label: "Mantenimiento del Taller",
    badge: "bg-teal-50 text-teal-700 border-teal-200",
  },
  {
    value: "Transporte",
    label: "Transporte, Fletes y Combustible",
    badge: "bg-violet-50 text-violet-700 border-violet-200",
  },
  {
    value: "Impuestos",
    label: "Impuestos, Permisos y Contabilidad",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
  },
  {
    value: "Marketing",
    label: "Publicidad y Marketing",
    badge: "bg-pink-50 text-pink-700 border-pink-200",
  },
  {
    value: "General",
    label: "General / Otros",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
] as const;

const CATEGORIA_BADGE_MAP: Record<string, string> = Object.fromEntries(
  CATEGORIAS_GASTO.map((c) => [c.value, c.badge])
);

export default function GastosClient({
  gastos,
  simboloMoneda,
}: GastosClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("Servicios");
  const [monto, setMonto] = useState("");
  const [loading, setLoading] = useState(false);
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const gastosFiltrados = useMemo(
    () =>
      gastos.filter((g) => {
        if (filtroCategoria && g.categoria !== filtroCategoria) return false;
        return isWithinDateRange(g.fecha, fechaDesde, fechaHasta);
      }),
    [gastos, filtroCategoria, fechaDesde, fechaHasta]
  );

  const totalFiltrado = useMemo(
    () => gastosFiltrados.reduce((acc, g) => acc + g.monto, 0),
    [gastosFiltrados]
  );
  const hayFiltro = Boolean(filtroCategoria || fechaDesde || fechaHasta);

  const totalGastos = useMemo(
    () => gastosFiltrados.reduce((acc, g) => acc + g.monto, 0),
    [gastosFiltrados]
  );

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/gastos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          descripcion,
          categoria,
          monto: Number(monto),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al registrar gasto.");
      } else {
        setModalOpen(false);
        setDescripcion("");
        setMonto("");
        alertaExito("Gasto registrado correctamente en el sistema.");
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const eliminar = async (id: number) => {
    const ok = await confirmarAccion({
      titulo: "¿Eliminar gasto?",
      texto: "Esta acción eliminará el registro de gasto permanentemente.",
      textoConfirmar: "Sí, eliminar",
      peligro: true,
    });
    if (!ok) return;
    mostrarCargando("Eliminando gasto...", "Por favor espera.");
    try {
      const res = await fetch("/api/gastos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        alertaExito("Registro de gasto eliminado con éxito.");
        router.refresh();
      } else {
        alertaError("Error al eliminar el gasto.");
      }
    } catch {
      alertaError("Error de conexión al eliminar el gasto.");
    }
  };

  const columns: ColumnDef<GastoRow>[] = [
    {
      key: "fecha",
      header: "Fecha y Hora",
      exportValue: (g) => new Date(g.fecha).toLocaleString("es-PE"),
      render: (g) => (
        <span className="text-slate-500">
          {new Date(g.fecha).toLocaleString("es-PE")}
        </span>
      ),
    },
    {
      key: "descripcion",
      header: "Descripción del Gasto",
      exportValue: (g) => g.descripcion,
      render: (g) => (
        <span className="font-semibold text-slate-900">{g.descripcion}</span>
      ),
    },
    {
      key: "categoria",
      header: "Categoría",
      exportValue: (g) => g.categoria,
      render: (g) => (
        <span
          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            CATEGORIA_BADGE_MAP[g.categoria] ??
            "border-slate-200 bg-slate-100 text-slate-700"
          }`}
        >
          {g.categoria}
        </span>
      ),
    },
    {
      key: "usuario_nombre",
      header: "Registrado Por",
      exportValue: (g) => g.usuario_nombre,
      render: (g) => (
        <span className="text-xs text-slate-500">{g.usuario_nombre}</span>
      ),
    },
    {
      key: "monto",
      header: "Monto",
      exportValue: (g) => g.monto.toFixed(2),
      className: "text-right",
      render: (g) => (
        <span className="font-mono font-bold text-red-600">
          - {simboloMoneda} {g.monto.toFixed(2)}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acción",
      sortable: false,
      className: "text-right",
      render: (g) => (
        <button
          type="button"
          onClick={() => eliminar(g.id)}
          title="Eliminar"
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          <i className="fa-solid fa-trash" />
        </button>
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
            Control de Gastos y Egresos
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Trazabilidad de compras, servicios del local, sueldos y salidas de dinero
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-plus" />
          <span>Registrar Gasto</span>
        </button>
      </div>

      {/* Tarjeta KPI Total Gastos */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border-[1.5px] border-red-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(239,68,68,0.06)] md:p-6">
        <div className="flex flex-wrap items-center gap-8">
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Gastos (Histórico)
            </div>
            <div
              className="text-3xl font-extrabold text-red-600"
              style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
            >
              {simboloMoneda} {totalGastos.toFixed(2)}
            </div>
          </div>
          {hayFiltro && (
            <div className="border-l border-slate-200 pl-6">
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                Subtotal Filtrado ({gastosFiltrados.length})
              </div>
              <div
                className="text-2xl font-extrabold text-slate-900"
                style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
              >
                {simboloMoneda} {totalFiltrado.toFixed(2)}
              </div>
            </div>
          )}
        </div>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-2xl text-red-600">
          <i className="fa-solid fa-money-bill-transfer" />
        </div>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={gastosFiltrados}
          columns={columns}
          exportTitle="gastos_taller"
          pdfTitle="Reporte de Gastos y Egresos"
          pdfSubtitle="Control financiero de compras, servicios del local, sueldos y egresos operativos"
          pdfSummary={(rows) => {
            const sum = rows.reduce((acc, r) => acc + Number(r.monto ?? 0), 0);
            return [
              {
                label: "Registros en Reporte",
                value: String(rows.length),
                accent: "dark",
              },
              {
                label: "Total Egresos",
                value: `${simboloMoneda}${sum.toFixed(2)}`,
                accent: "rose",
              },
              {
                label: "Total Histórico",
                value: `${simboloMoneda}${totalGastos.toFixed(2)}`,
                accent: "orange",
              },
            ];
          }}
          searchPlaceholder="Buscar gasto..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Categoría
                </label>
                <select
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todas</option>
                  {CATEGORIAS_GASTO.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.value}
                    </option>
                  ))}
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
              {(filtroCategoria || fechaDesde || fechaHasta) && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroCategoria("");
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Gasto / Egreso"
      >
        <form onSubmit={handleCrear} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Descripción *
            </label>
            <input
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej: Pago de luz, compra de herramientas..."
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Categoría
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              >
                {CATEGORIAS_GASTO.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Monto *
              </label>
              <div className="flex overflow-hidden rounded-xl border-[1.5px] border-slate-200 bg-slate-50 focus-within:border-[#ff6a00] focus-within:bg-white">
                <span className="flex items-center border-r border-slate-200 px-3 text-sm font-bold text-slate-500">
                  {simboloMoneda}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full bg-transparent px-3 py-2.5 text-[0.92rem] text-slate-800 outline-none"
                />
              </div>
            </div>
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
              <span>{loading ? "Guardando..." : "Guardar Gasto"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
