"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Chart,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  DoughnutController,
  BarController,
  LineController,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import {
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";
import type {
  GastoCategoriaRow,
  MovimientoCajaRow,
  OrdenPeriodoRow,
  ReporteGerencialData,
  StockCriticoRow,
  TopClienteRow,
  TopProductoRow,
} from "@/lib/reportesData";

Chart.register(
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  DoughnutController,
  BarController,
  LineController,
  Tooltip,
  Legend,
  Filler
);

interface ReportesClientProps {
  data: ReporteGerencialData;
  nombreSistema: string;
  simboloMoneda: string;
}

type TabKey = "caja" | "taller" | "inventario" | "clientes";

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

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function ReportesClient({
  data,
  nombreSistema,
  simboloMoneda,
}: ReportesClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("caja");
  const [desdeInput, setDesdeInput] = useState(data.fechaInicio);
  const [hastaInput, setHastaInput] = useState(data.fechaFin);
  const [prevRange, setPrevRange] = useState({
    inicio: data.fechaInicio,
    fin: data.fechaFin,
  });

  const estadosRef = useRef<HTMLCanvasElement>(null);
  const historialRef = useRef<HTMLCanvasElement>(null);

  if (
    prevRange.inicio !== data.fechaInicio ||
    prevRange.fin !== data.fechaFin
  ) {
    setPrevRange({ inicio: data.fechaInicio, fin: data.fechaFin });
    setDesdeInput(data.fechaInicio);
    setHastaInput(data.fechaFin);
  }

  useEffect(() => {
    const charts: Chart[] = [];

    if (tab === "taller" && estadosRef.current) {
      charts.push(
        new Chart(estadosRef.current, {
          type: "doughnut",
          data: {
            labels: data.chartEstados.labels,
            datasets: [
              {
                data: data.chartEstados.data,
                backgroundColor: data.chartEstados.colors,
                borderWidth: 0,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "66%",
            plugins: {
              legend: {
                position: "bottom",
                labels: { boxWidth: 12, padding: 14 },
              },
            },
          },
        })
      );
    }

    if (tab === "clientes" && historialRef.current) {
      charts.push(
        new Chart(historialRef.current, {
          type: "line",
          data: {
            labels: data.chartHistorial.labels,
            datasets: [
              {
                label: "Ingresos (Ventas + Taller)",
                data: data.chartHistorial.ingreso,
                borderColor: "#10b981",
                backgroundColor: "rgba(16, 185, 129, 0.12)",
                tension: 0.35,
                fill: true,
              },
              {
                label: "Gastos Operativos",
                data: data.chartHistorial.gasto,
                borderColor: "#ef4444",
                backgroundColor: "rgba(239, 68, 68, 0.08)",
                tension: 0.35,
                fill: true,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } },
            plugins: { legend: { position: "top" } },
          },
        })
      );
    }

    return () => {
      charts.forEach((c) => c.destroy());
    };
  }, [tab, data.chartEstados, data.chartHistorial]);

  const aplicarRango = (d: string, h: string) => {
    setDesdeInput(d);
    setHastaInput(h);
    router.push(`/reportes?desde=${d}&hasta=${h}`);
  };

  const aplicarAtajo = (preset: "hoy" | "7dias" | "mes" | "mes_pasado") => {
    const now = new Date();
    if (preset === "hoy") {
      const today = toIsoDate(now);
      aplicarRango(today, today);
      return;
    }
    if (preset === "7dias") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      aplicarRango(toIsoDate(start), toIsoDate(now));
      return;
    }
    if (preset === "mes") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      aplicarRango(toIsoDate(start), toIsoDate(now));
      return;
    }
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    aplicarRango(toIsoDate(prevStart), toIsoDate(prevEnd));
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    aplicarRango(desdeInput, hastaInput);
  };

  const descargarPdfGerencial = async () => {
    const fileName = `REPORTE_${data.fechaInicio}_AL_${data.fechaFin}.pdf`;
    mostrarCargando("Generando Reporte PDF...", "Compilando cifras gerenciales...");
    try {
      const res = await fetch(
        `/api/reportes/pdf?desde=${encodeURIComponent(
          data.fechaInicio
        )}&hasta=${encodeURIComponent(data.fechaFin)}`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alertaError(errData.error || "No se pudo generar el reporte PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      cerrarCargando();
      alertaExito(`Reporte ${fileName} descargado.`);
    } catch {
      alertaError("Error de conexión al descargar el reporte.");
    }
  };

  const movColumns: ColumnDef<MovimientoCajaRow>[] = [
    {
      key: "fecha",
      header: "Fecha",
      exportValue: (m) => new Date(m.fecha).toLocaleString("es-PE"),
      render: (m) => (
        <span className="text-xs text-slate-500">
          {new Date(m.fecha).toLocaleString("es-PE")}
        </span>
      ),
    },
    {
      key: "tipo",
      header: "Tipo",
      exportValue: (m) => m.tipo,
      render: (m) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            m.tipo === "Egreso"
              ? "bg-red-100 text-red-700"
              : m.tipo === "Ingreso Taller"
              ? "bg-blue-100 text-blue-700"
              : "bg-emerald-100 text-emerald-800"
          }`}
        >
          {m.tipo}
        </span>
      ),
    },
    {
      key: "referencia",
      header: "Referencia",
      exportValue: (m) => m.referencia,
      render: (m) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          {m.referencia}
        </span>
      ),
    },
    {
      key: "detalle",
      header: "Detalle / Cliente",
      exportValue: (m) => m.detalle,
      render: (m) => (
        <span className="text-xs font-medium text-slate-700">{m.detalle}</span>
      ),
    },
    {
      key: "monto",
      header: "Monto",
      exportValue: (m) =>
        m.tipo === "Egreso" ? `-${m.monto.toFixed(2)}` : m.monto.toFixed(2),
      className: "text-right",
      render: (m) => (
        <span
          className={`font-mono text-sm font-bold ${
            m.tipo === "Egreso" ? "text-red-600" : "text-emerald-600"
          }`}
        >
          {m.tipo === "Egreso" ? "- " : "+ "}
          {simboloMoneda}
          {m.monto.toFixed(2)}
        </span>
      ),
    },
  ];

  const gastoCatColumns: ColumnDef<GastoCategoriaRow>[] = [
    {
      key: "categoria",
      header: "Categoría",
      exportValue: (g) => g.categoria,
      render: (g) => (
        <span className="font-semibold text-slate-800">{g.categoria}</span>
      ),
    },
    {
      key: "cantidad",
      header: "Cant.",
      exportValue: (g) => g.cantidad,
      className: "text-center",
    },
    {
      key: "porcentaje",
      header: "% Gasto",
      exportValue: (g) => `${g.porcentaje.toFixed(1)}%`,
      className: "text-right",
      render: (g) => (
        <span className="text-xs font-semibold text-slate-600">
          {g.porcentaje.toFixed(1)}%
        </span>
      ),
    },
    {
      key: "monto",
      header: "Total",
      exportValue: (g) => g.monto.toFixed(2),
      className: "text-right",
      render: (g) => (
        <span className="font-mono font-bold text-red-600">
          {simboloMoneda}
          {g.monto.toFixed(2)}
        </span>
      ),
    },
  ];

  const ordenCols: ColumnDef<OrdenPeriodoRow>[] = [
    {
      key: "ticket",
      header: "# Ticket",
      exportValue: (o) => o.ticket,
      render: (o) => (
        <Link
          href={`/ordenes/detalle?id=${o.id}`}
          className="font-mono font-bold text-slate-900 no-underline hover:text-[#ff5500]"
        >
          {o.ticket}
        </Link>
      ),
    },
    {
      key: "cliente",
      header: "Cliente / Vehículo",
      exportValue: (o) => `${o.cliente} (${o.vehiculo})`,
      render: (o) => (
        <div>
          <div className="text-xs font-bold text-slate-800">{o.cliente}</div>
          <div className="text-[11px] text-slate-500">{o.vehiculo}</div>
        </div>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      exportValue: (o) => ESTADO_LABEL[o.estado] ?? o.estado,
      render: (o) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            ESTADO_BADGE[o.estado] ?? "bg-slate-100 text-slate-700"
          }`}
        >
          {ESTADO_LABEL[o.estado] ?? o.estado}
        </span>
      ),
    },
    {
      key: "mano_obra",
      header: "M. Obra",
      exportValue: (o) => o.mano_obra.toFixed(2),
      className: "text-right",
      render: (o) => (
        <span className="font-mono text-xs text-slate-600">
          {simboloMoneda}
          {o.mano_obra.toFixed(2)}
        </span>
      ),
    },
    {
      key: "repuestos",
      header: "Repuestos",
      exportValue: (o) => o.repuestos.toFixed(2),
      className: "text-right",
      render: (o) => (
        <span className="font-mono text-xs text-slate-600">
          {simboloMoneda}
          {o.repuestos.toFixed(2)}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      exportValue: (o) => o.total.toFixed(2),
      className: "text-right",
      render: (o) => (
        <span className="font-mono font-bold text-slate-900">
          {simboloMoneda}
          {o.total.toFixed(2)}
        </span>
      ),
    },
  ];

  const stockCriticoCols: ColumnDef<StockCriticoRow>[] = [
    {
      key: "codigo",
      header: "Código",
      exportValue: (p) => p.codigo,
      render: (p) => (
        <span className="font-mono text-xs font-bold text-slate-700">
          {p.codigo}
        </span>
      ),
    },
    {
      key: "nombre",
      header: "Producto",
      exportValue: (p) => p.nombre,
      render: (p) => (
        <span className="text-xs font-bold text-slate-900">{p.nombre}</span>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      exportValue: (p) => p.stock,
      className: "text-center",
      render: (p) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
            p.stock === 0
              ? "bg-red-100 text-red-700"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {p.stock === 0 ? "Agotado (0)" : `${p.stock} uds`}
        </span>
      ),
    },
    {
      key: "precio_compra",
      header: "Costo Unit.",
      exportValue: (p) => p.precio_compra.toFixed(2),
      className: "text-right",
      render: (p) => (
        <span className="font-mono text-xs text-slate-600">
          {simboloMoneda}
          {p.precio_compra.toFixed(2)}
        </span>
      ),
    },
    {
      key: "precio_venta",
      header: "P. Venta",
      exportValue: (p) => p.precio_venta.toFixed(2),
      className: "text-right",
      render: (p) => (
        <span className="font-mono text-xs font-bold text-slate-900">
          {simboloMoneda}
          {p.precio_venta.toFixed(2)}
        </span>
      ),
    },
  ];

  const topProdCols: ColumnDef<TopProductoRow>[] = [
    {
      key: "codigo",
      header: "Código",
      exportValue: (p) => p.codigo,
      render: (p) => (
        <span className="font-mono text-xs font-bold text-slate-600">
          {p.codigo}
        </span>
      ),
    },
    {
      key: "nombre",
      header: "Producto / Repuesto",
      exportValue: (p) => p.nombre,
      render: (p) => (
        <span className="text-xs font-bold text-slate-800">{p.nombre}</span>
      ),
    },
    {
      key: "unidades",
      header: "Salidas",
      exportValue: (p) => p.unidades,
      className: "text-center",
      render: (p) => (
        <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-[#ff5500]">
          {p.unidades} uds
        </span>
      ),
    },
    {
      key: "ingresos",
      header: "Facturado",
      exportValue: (p) => p.ingresos.toFixed(2),
      className: "text-right",
      render: (p) => (
        <span className="font-mono font-bold text-emerald-600">
          {simboloMoneda}
          {p.ingresos.toFixed(2)}
        </span>
      ),
    },
  ];

  const topClienteCols: ColumnDef<TopClienteRow>[] = [
    {
      key: "nombre",
      header: "Cliente",
      exportValue: (c) => c.nombre,
      render: (c) => (
        <Link
          href={`/clientes/perfil?id=${c.id}`}
          className="font-bold text-slate-900 no-underline hover:text-[#ff5500]"
        >
          {c.nombre}
        </Link>
      ),
    },
    {
      key: "telefono",
      header: "Teléfono",
      exportValue: (c) => c.telefono,
      render: (c) => (
        <span className="text-xs text-slate-500">{c.telefono}</span>
      ),
    },
    {
      key: "ordenes_count",
      header: "Órdenes",
      exportValue: (c) => c.ordenes_count,
      className: "text-center",
    },
    {
      key: "ventas_count",
      header: "Compras POS",
      exportValue: (c) => c.ventas_count,
      className: "text-center",
    },
    {
      key: "total",
      header: "Total Facturado",
      exportValue: (c) => c.total.toFixed(2),
      className: "text-right",
      render: (c) => (
        <span className="font-mono font-bold text-emerald-600">
          {simboloMoneda}
          {c.total.toFixed(2)}
        </span>
      ),
    },
  ];

  const tabs: { key: TabKey; label: string; icon: string }[] = [
    {
      key: "caja",
      label: "Flujo de Caja y Gastos",
      icon: "fa-money-bill-trend-up",
    },
    {
      key: "taller",
      label: `Taller y Órdenes (${data.ordenesPeriodo.length})`,
      icon: "fa-wrench",
    },
    {
      key: "inventario",
      label: `Inventario y Reposición (${data.inventario.criticos_count})`,
      icon: "fa-boxes-stacked",
    },
    {
      key: "clientes",
      label: "Top Clientes y Tendencia",
      icon: "fa-users",
    },
  ];

  return (
    <div className="px-1 py-1.5">
      {/* Cabecera */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="mb-0.5 text-[1.45rem] font-extrabold tracking-[-0.5px] text-slate-900 md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Centro de Reportes Gerenciales
          </h1>
          <p className="mb-0 text-[0.88rem] font-medium text-slate-500">
            Flujo de caja, productividad del taller, valorización de inventario y clientes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={descargarPdfGerencial}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-600/80 bg-gradient-to-b from-rose-500 to-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:from-rose-600 hover:to-rose-700"
          >
            <i className="fa-solid fa-file-pdf text-sm" />
            <span>Descargar Reporte PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-print" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Filtro de Fechas + Atajos Rápidos */}
      <div className="mb-5 rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] print:hidden">
        <form
          onSubmit={handleFilterSubmit}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div className="grid w-full grid-cols-2 items-end gap-3 sm:flex sm:w-auto sm:flex-wrap">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Desde
              </label>
              <input
                type="date"
                value={desdeInput}
                onChange={(e) => setDesdeInput(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#ff5500] focus:bg-white sm:w-auto"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                Hasta
              </label>
              <input
                type="date"
                value={hastaInput}
                onChange={(e) => setHastaInput(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#ff5500] focus:bg-white sm:w-auto"
              />
            </div>
            <button
              type="submit"
              className="col-span-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 sm:col-span-1"
            >
              <i className="fa-solid fa-filter" />
              <span>Aplicar</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase text-slate-400">
              Atajos:
            </span>
            {[
              { key: "hoy" as const, label: "Hoy" },
              { key: "7dias" as const, label: "Últimos 7 días" },
              { key: "mes" as const, label: "Este Mes" },
              { key: "mes_pasado" as const, label: "Mes Anterior" },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => aplicarAtajo(p.key)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#ff5500]/50 hover:bg-orange-50 hover:text-[#ff5500]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* 4 KPIs Financieros */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs">
          <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Ingresos Taller</span>
            <i className="fa-solid fa-wrench text-blue-600" />
          </div>
          <div
            className="text-2xl font-extrabold text-slate-900"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {data.balance.ingresos_taller.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            M.O: {simboloMoneda}
            {data.balance.mano_obra_taller.toFixed(2)} · Rep: {simboloMoneda}
            {data.balance.repuestos_taller.toFixed(2)} (
            {data.balance.ordenes_entregadas_count} ent.)
          </div>
        </div>

        <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs">
          <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Ventas Mostrador (POS)</span>
            <i className="fa-solid fa-cash-register text-emerald-600" />
          </div>
          <div
            className="text-2xl font-extrabold text-emerald-600"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {data.balance.ingresos_pos.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {data.balance.ventas_pos_count} comprobantes emitidos
          </div>
        </div>

        <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs">
          <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Gastos Operativos</span>
            <i className="fa-solid fa-arrow-trend-down text-rose-600" />
          </div>
          <div
            className="text-2xl font-extrabold text-rose-600"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {data.balance.gastos_totales.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {data.balance.gastos_count} egresos registrados en el periodo
          </div>
        </div>

        <div className="rounded-[20px] bg-slate-900 p-5 text-white shadow-md">
          <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Utilidad Neta Real</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                data.balance.utilidad_neta >= 0
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-red-500/20 text-red-300"
              }`}
            >
              Margen {data.balance.margen_pct.toFixed(1)}%
            </span>
          </div>
          <div
            className="text-2xl font-extrabold text-[#ff7700]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {data.balance.utilidad_neta.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Ingresos ({simboloMoneda}
            {data.balance.ingresos_totales.toFixed(2)}) − Gastos
          </div>
        </div>
      </div>

      {/* Pestañas de Reportes */}
      <div className="mb-5 flex flex-wrap gap-2 print:hidden">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === t.key
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <i
              className={`fa-solid ${t.icon} ${
                tab === t.key ? "text-[#ff7700]" : "text-slate-400"
              }`}
            />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Contenido de cada pestaña */}
      {tab === "caja" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-8">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              <i className="fa-solid fa-book mr-2 text-[#ff5500]" />
              Libro de Movimientos (Ingresos y Egresos del Periodo)
            </h2>
            <DataTable
              data={data.movimientos}
              columns={movColumns}
              exportTitle={`flujo_caja_${data.fechaInicio}_${data.fechaFin}`}
              pdfTitle="Reporte de Flujo de Caja"
              pdfSubtitle={`Movimientos del ${data.fechaInicio} al ${data.fechaFin}`}
              pdfOrganization={nombreSistema}
              pageSize={8}
              searchPlaceholder="Buscar movimiento..."
              emptyMessage="No hay movimientos en el rango seleccionado."
            />
          </div>

          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-4">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              <i className="fa-solid fa-layer-group mr-2 text-rose-600" />
              Gastos por Categoría
            </h2>
            <DataTable
              data={data.gastosPorCategoria}
              columns={gastoCatColumns}
              exportTitle={`gastos_categoria_${data.fechaInicio}_${data.fechaFin}`}
              pdfTitle="Gastos por Categoría"
              pdfSubtitle={`Periodo ${data.fechaInicio} al ${data.fechaFin}`}
              pdfOrganization={nombreSistema}
              pageSize={8}
              searchPlaceholder="Filtrar categoría..."
              emptyMessage="Sin gastos en este periodo."
            />
          </div>
        </div>
      )}

      {tab === "taller" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-base font-bold text-slate-900">
                <i className="fa-solid fa-clipboard-list mr-2 text-blue-600" />
                Órdenes Ingresadas en el Periodo
              </h2>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                En proceso / Por cobrar: {simboloMoneda}
                {data.balance.por_cobrar_taller.toFixed(2)} (
                {data.balance.ordenes_activas_count} activas)
              </span>
            </div>
            <DataTable
              data={data.ordenesPeriodo}
              columns={ordenCols}
              exportTitle={`ordenes_periodo_${data.fechaInicio}_${data.fechaFin}`}
              pdfTitle="Reporte de Productividad del Taller"
              pdfSubtitle={`Órdenes del ${data.fechaInicio} al ${data.fechaFin}`}
              pdfOrganization={nombreSistema}
              pageSize={8}
              searchPlaceholder="Buscar orden o cliente..."
              emptyMessage="No hay órdenes en este periodo."
            />
          </div>

          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-4">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              <i className="fa-solid fa-chart-pie mr-2 text-[#ff5500]" />
              Distribución Global de Órdenes
            </h2>
            <div className="relative h-[220px] md:h-[280px]">
              <canvas ref={estadosRef} />
            </div>
          </div>
        </div>
      )}

      {tab === "inventario" && (
        <div className="space-y-5">
          {/* KPIs de Valorización */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[18px] border border-slate-200 bg-white p-4">
              <div className="text-xs font-bold uppercase text-slate-500">
                Capital Invertido (Costo)
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900">
                {simboloMoneda} {data.inventario.capital_costo.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500">
                {data.inventario.total_unidades} unidades en{" "}
                {data.inventario.total_productos} productos activos
              </div>
            </div>
            <div className="rounded-[18px] border border-slate-200 bg-white p-4">
              <div className="text-xs font-bold uppercase text-slate-500">
                Valor Comercial (Venta)
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-blue-600">
                {simboloMoneda} {data.inventario.valor_venta.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500">
                Ingreso bruto estimado de stock actual
              </div>
            </div>
            <div className="rounded-[18px] border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="text-xs font-bold uppercase text-emerald-700">
                Ganancia Bruta Proyectada
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-700">
                {simboloMoneda} {data.inventario.ganancia_proyectada.toFixed(2)}
              </div>
              <div className="text-[11px] text-emerald-700/80">
                Diferencia entre valor venta y costo
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-6">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                <i className="fa-solid fa-triangle-exclamation mr-2 text-amber-500" />
                Alerta de Reposición (Stock ≤ 5)
              </h2>
              <DataTable
                data={data.inventario.stockCritico}
                columns={stockCriticoCols}
                exportTitle="stock_critico_reposicion"
                pdfTitle="Reporte de Stock Crítico y Reposición"
                pdfSubtitle="Productos activos con 5 unidades o menos"
                pdfOrganization={nombreSistema}
                pageSize={7}
                searchPlaceholder="Buscar repuesto..."
                emptyMessage="Todo el inventario tiene stock saludable (> 5)."
              />
            </div>

            <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-6">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                <i className="fa-solid fa-trophy mr-2 text-[#ff5500]" />
                Productos Más Usados / Vendidos en el Periodo
              </h2>
              <DataTable
                data={data.inventario.topProductos}
                columns={topProdCols}
                exportTitle={`top_productos_${data.fechaInicio}_${data.fechaFin}`}
                pdfTitle="Ranking de Productos Más Vendidos"
                pdfSubtitle={`Salidas en POS y Taller (${data.fechaInicio} al ${data.fechaFin})`}
                pdfOrganization={nombreSistema}
                pageSize={7}
                searchPlaceholder="Buscar producto..."
                emptyMessage="Sin salidas de productos en este periodo."
              />
            </div>
          </div>
        </div>
      )}

      {tab === "clientes" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-6">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              <i className="fa-solid fa-award mr-2 text-[#ff5500]" />
              Top Clientes del Periodo
            </h2>
            <DataTable
              data={data.topClientes}
              columns={topClienteCols}
              exportTitle={`top_clientes_${data.fechaInicio}_${data.fechaFin}`}
              pdfTitle="Reporte de Clientes Frecuentes"
              pdfSubtitle={`Facturación del ${data.fechaInicio} al ${data.fechaFin}`}
              pdfOrganization={nombreSistema}
              pageSize={7}
              searchPlaceholder="Buscar cliente..."
              emptyMessage="No hay facturación a clientes registrados en este periodo."
            />
          </div>

          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-xs lg:col-span-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              <i className="fa-solid fa-chart-line mr-2 text-emerald-600" />
              Tendencia Semestral (Ingresos vs Gastos)
            </h2>
            <div className="relative h-[240px] md:h-[300px]">
              <canvas ref={historialRef} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
