"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Chart,
  BarElement,
  CategoryScale,
  LinearScale,
  BarController,
  Tooltip,
  Legend,
} from "chart.js";

Chart.register(
  BarElement,
  CategoryScale,
  LinearScale,
  BarController,
  Tooltip,
  Legend
);

export interface DashboardOrden {
  id: number;
  cliente: string;
  placa: string;
  equipo_marca: string;
  equipo_modelo: string;
  fecha_recepcion: string;
  estado: string;
  total: number;
}

interface DashboardClientProps {
  simboloMoneda: string;
  kpis: {
    pendientes: number;
    listos: number;
    montoPorCobrar: number;
    ingresosHoy: number;
    ingresosMes: number;
    gastosMes: number;
    utilidadMes: number;
    clientesCount: number;
    vehiculosCount: number;
    productosCount: number;
  };
  listosOrdenes: {
    id: number;
    cliente: string;
    placa: string;
    vehiculo: string;
    total: number;
  }[];
  stockCritico: {
    id: number;
    codigo: string;
    nombre: string;
    stock: number;
  }[];
  recientes: DashboardOrden[];
  chartSemana: {
    labels: string[];
    taller: number[];
    pos: number[];
  };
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

export default function DashboardClient({
  simboloMoneda,
  kpis,
  listosOrdenes,
  stockCritico,
  recientes,
  chartSemana,
}: DashboardClientProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const semanaRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!semanaRef.current) return;
    const chart = new Chart(semanaRef.current, {
      type: "bar",
      data: {
        labels: chartSemana.labels,
        datasets: [
          {
            label: "Taller (Entregadas)",
            data: chartSemana.taller,
            backgroundColor: "#ff5500",
            borderRadius: 6,
          },
          {
            label: "Mostrador (POS)",
            data: chartSemana.pos,
            backgroundColor: "#0f172a",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true },
        },
        plugins: {
          legend: {
            position: "top",
            labels: { boxWidth: 12, padding: 14 },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [chartSemana]);

  return (
    <div className="px-1 py-1.5">
      {/* Header Superior */}
      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:flex-wrap sm:gap-4">
        <div className="min-w-0">
          <h1
            className="mb-0 text-[1.25rem] font-extrabold leading-tight tracking-[-0.5px] text-slate-900 sm:mb-0.5 sm:text-[1.45rem] md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Panel de Control
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Pulso diario del taller, finanzas del mes y alertas prioritarias
          </p>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((p) => !p)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
          >
            <i className="fa-solid fa-plus" />
            <span>Acción Rápida</span>
            <i className="fa-solid fa-chevron-down ml-0.5 text-[10px] sm:ml-1 sm:text-xs" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-30 mt-2 w-52 rounded-[14px] border border-slate-100 bg-white p-1.5 shadow-xl">
              <Link
                href="/ordenes"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
              >
                <i className="fa-regular fa-clipboard text-blue-600" />
                <span>Nueva Orden</span>
              </Link>
              <Link
                href="/ventas/crear"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
              >
                <i className="fa-solid fa-cart-plus text-emerald-600" />
                <span>Nueva Venta (POS)</span>
              </Link>
              <Link
                href="/clientes"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
              >
                <i className="fa-regular fa-user text-amber-500" />
                <span>Nuevo Cliente</span>
              </Link>
              <Link
                href="/gastos"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
              >
                <i className="fa-solid fa-money-bill-transfer text-rose-500" />
                <span>Registrar Gasto</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* 4 Tarjetas KPI Principales */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-6 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border-[1.5px] border-slate-100 bg-white p-3.5 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] sm:rounded-[20px] sm:p-5">
          <div className="mb-1.5 flex items-start justify-between gap-1.5 sm:mb-2 sm:items-center">
            <span className="text-[10px] font-bold uppercase leading-tight tracking-wide text-amber-700 sm:text-[11px] sm:tracking-wider">
              En Taller (Activos)
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600 sm:h-9 sm:w-9 sm:rounded-xl sm:text-base">
              <i className="fa-solid fa-car-wrench" />
            </div>
          </div>
          <div
            className="text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {kpis.pendientes}
          </div>
          <div className="mt-1 text-[10px] leading-snug text-slate-500 sm:text-[11px]">
            Vehículos pendientes o en diagnóstico
          </div>
        </div>

        <div className="rounded-2xl border-[1.5px] border-slate-100 bg-white p-3.5 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] sm:rounded-[20px] sm:p-5">
          <div className="mb-1.5 flex items-start justify-between gap-1.5 sm:mb-2 sm:items-center">
            <span className="text-[10px] font-bold uppercase leading-tight tracking-wide text-emerald-700 sm:text-[11px] sm:tracking-wider">
              Listos para Entregar
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs text-emerald-600 sm:h-9 sm:w-9 sm:rounded-xl sm:text-base">
              <i className="fa-solid fa-circle-check" />
            </div>
          </div>
          <div
            className="text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {kpis.listos}
          </div>
          <div className="mt-1 text-[10px] font-semibold leading-snug text-emerald-700 sm:text-[11px]">
            Por cobrar: {simboloMoneda}
            {kpis.montoPorCobrar.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl border-[1.5px] border-slate-100 bg-white p-3.5 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] sm:rounded-[20px] sm:p-5">
          <div className="mb-1.5 flex items-start justify-between gap-1.5 sm:mb-2 sm:items-center">
            <span className="text-[10px] font-bold uppercase leading-tight tracking-wide text-blue-700 sm:text-[11px] sm:tracking-wider">
              Ingresos de Hoy / Mes
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs text-blue-600 sm:h-9 sm:w-9 sm:rounded-xl sm:text-base">
              <i className="fa-solid fa-wallet" />
            </div>
          </div>
          <div
            className="text-xl font-extrabold leading-tight text-slate-900 sm:text-3xl"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {kpis.ingresosHoy.toFixed(2)}
          </div>
          <div className="mt-1 text-[10px] leading-snug text-slate-500 sm:text-[11px]">
            Acumulado mes: {simboloMoneda}
            {kpis.ingresosMes.toFixed(2)}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 p-3.5 text-white shadow-md sm:rounded-[20px] sm:p-5">
          <div className="mb-1.5 flex items-start justify-between gap-1.5 sm:mb-2 sm:items-center">
            <span className="text-[10px] font-bold uppercase leading-tight tracking-wide text-slate-400 sm:text-[11px] sm:tracking-wider">
              Utilidad Neta del Mes
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ff5500]/20 text-xs text-[#ff7700] sm:h-9 sm:w-9 sm:rounded-xl sm:text-base">
              <i className="fa-solid fa-chart-line" />
            </div>
          </div>
          <div
            className="text-xl font-extrabold leading-tight text-[#ff7700] sm:text-3xl"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            {simboloMoneda} {kpis.utilidadMes.toFixed(2)}
          </div>
          <div className="mt-1 text-[10px] leading-snug text-slate-400 sm:text-[11px]">
            Gastos del mes: {simboloMoneda}
            {kpis.gastosMes.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Fila Media: Gráfico Semanal + Alertas Prioritarias */}
      <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-5 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="m-0 text-base font-bold text-slate-900">
                <i className="fa-solid fa-chart-column mr-2 text-[#ff5500]" />
                Ingresos de los Últimos 7 Días
              </h2>
              <p className="m-0 text-xs text-slate-500">
                Comparativa diaria entre órdenes entregadas y ventas POS
              </p>
            </div>
            <Link
              href="/reportes"
              className="text-xs font-bold text-[#ff5500] no-underline hover:underline"
            >
              Ver reportes →
            </Link>
          </div>
          <div className="relative h-[260px]">
            <canvas ref={semanaRef} />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          {/* Listos para Entregar */}
          <div className="overflow-hidden rounded-[20px] border-[1.5px] border-emerald-100 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-5 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                <i className="fa-solid fa-car-side mr-1.5" />
                Listos para Entregar ({kpis.listos})
              </span>
              <Link
                href="/ordenes"
                className="text-[11px] font-bold text-emerald-700 no-underline hover:underline"
              >
                Ver órdenes
              </Link>
            </div>
            {listosOrdenes.length === 0 ? (
              <p className="m-0 px-5 py-4 text-center text-xs text-slate-400">
                No hay vehículos pendientes de entrega.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {listosOrdenes.map((o) => (
                  <Link
                    key={o.id}
                    href={`/ordenes/detalle?id=${o.id}`}
                    className="flex items-center justify-between px-5 py-2.5 text-xs no-underline transition hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="truncate font-bold text-slate-800">
                        <span className="font-mono text-[#ff5500]">
                          {o.placa}
                        </span>{" "}
                        · {o.cliente}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        ORD-{String(o.id).padStart(4, "0")} · {o.vehiculo}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-emerald-600">
                      {simboloMoneda}
                      {o.total.toFixed(2)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Alertas de Stock Crítico */}
          <div className="overflow-hidden rounded-[20px] border-[1.5px] border-amber-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/70 px-5 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                <i className="fa-solid fa-triangle-exclamation mr-1.5" />
                Stock Crítico / Agotado
              </span>
              <Link
                href="/productos"
                className="text-[11px] font-bold text-amber-800 no-underline hover:underline"
              >
                Ir a inventario
              </Link>
            </div>
            {stockCritico.length === 0 ? (
              <p className="m-0 px-5 py-4 text-center text-xs text-slate-400">
                Todo el inventario tiene stock saludable (&gt; 5 uds).
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {stockCritico.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-5 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="truncate font-semibold text-slate-800">
                        {p.nombre}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {p.codigo}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.stock === 0
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {p.stock === 0 ? "Agotado" : `${p.stock} uds`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Últimas 5 Órdenes Recibidas */}
      <div className="mb-5 overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 md:px-6 md:py-4">
          <div className="flex items-center gap-2.5 text-base font-bold text-slate-900">
            <i className="fa-solid fa-clock-rotate-left text-[#ff5500]" />
            <span>Últimas 5 Órdenes Recibidas</span>
          </div>
          <Link
            href="/ordenes"
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 no-underline hover:bg-slate-100"
          >
            Ver todas →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr className="whitespace-nowrap md:whitespace-normal">
                <th className="px-3.5 py-2.5 md:px-6 md:py-3">Ticket</th>
                <th className="px-3.5 py-2.5 md:px-6 md:py-3">Cliente</th>
                <th className="px-3.5 py-2.5 md:px-6 md:py-3">Vehículo / Placa</th>
                <th className="px-3.5 py-2.5 md:px-6 md:py-3">Fecha</th>
                <th className="px-3.5 py-2.5 md:px-6 md:py-3">Estado</th>
                <th className="px-3.5 py-2.5 text-right md:px-6 md:py-3">Total</th>
                <th className="px-3.5 py-2.5 text-right md:px-6 md:py-3">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recientes.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-8 text-center text-sm text-slate-400"
                  >
                    Aún no hay órdenes registradas.
                  </td>
                </tr>
              ) : (
                recientes.map((o) => (
                  <tr
                    key={o.id}
                    className="whitespace-nowrap hover:bg-slate-50/70 md:whitespace-normal"
                  >
                    <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 md:px-6 md:py-3">
                      ORD-{String(o.id).padStart(4, "0")}
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-800 md:px-6 md:py-3">
                      {o.cliente}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-700 md:px-6 md:py-3">
                      <span className="mr-2 inline-block whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 font-mono font-bold text-white">
                        {o.placa}
                      </span>
                      {o.equipo_marca} {o.equipo_modelo}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-500 md:px-6 md:py-3">
                      {new Date(o.fecha_recepcion).toLocaleDateString("es-PE")}
                    </td>
                    <td className="px-3.5 py-2.5 md:px-6 md:py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          ESTADO_BADGE[o.estado] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ESTADO_LABEL[o.estado] ?? o.estado}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900 md:px-6 md:py-3">
                      {simboloMoneda}
                      {o.total.toFixed(2)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right md:px-6 md:py-3">
                      <Link
                        href={`/ordenes/detalle?id=${o.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/60 px-2.5 py-1 text-xs font-semibold text-blue-600 no-underline hover:bg-blue-100"
                      >
                        <i className="fa-solid fa-eye" /> Ver
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pie con Contadores Globales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/clientes"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 no-underline shadow-2xs transition hover:border-[#ff5500]/50"
        >
          <span className="text-xs font-bold text-slate-600">
            <i className="fa-solid fa-users mr-2 text-blue-600" />
            Clientes Activos
          </span>
          <span className="font-mono text-lg font-extrabold text-slate-900">
            {kpis.clientesCount}
          </span>
        </Link>
        <Link
          href="/vehiculos"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 no-underline shadow-2xs transition hover:border-[#ff5500]/50"
        >
          <span className="text-xs font-bold text-slate-600">
            <i className="fa-solid fa-car mr-2 text-[#ff5500]" />
            Vehículos Registrados
          </span>
          <span className="font-mono text-lg font-extrabold text-slate-900">
            {kpis.vehiculosCount}
          </span>
        </Link>
        <Link
          href="/productos"
          className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 no-underline shadow-2xs transition hover:border-[#ff5500]/50"
        >
          <span className="text-xs font-bold text-slate-600">
            <i className="fa-solid fa-boxes-stacked mr-2 text-emerald-600" />
            Productos en Inventario
          </span>
          <span className="font-mono text-lg font-extrabold text-slate-900">
            {kpis.productosCount}
          </span>
        </Link>
      </div>
    </div>
  );
}
