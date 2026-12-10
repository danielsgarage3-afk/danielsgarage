"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchSelect, { type SelectOption } from "@/components/ui/SearchSelect";
import {
  confirmarAccion,
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";
import { canTransitionOrden, isFinalOrdenEstado } from "@/lib/ordenEstados";
import { buildWhatsAppOrdenMessage } from "@/lib/whatsappOrden";

interface OrdenDetalleProps {
  orden: {
    id: number;
    estado: string;
    placa: string;
    equipo_tipo: string;
    equipo_marca: string;
    equipo_modelo: string;
    anio?: number | null;
    color?: string;
    kilometraje?: number | null;
    nivel_combustible?: string;
    falla_reportada: string;
    observaciones_tecnicas: string;
    costo_mano_obra: number;
    total: number;
    cliente_nombre: string;
    cliente_telefono: string;
    cliente_email: string;
  };
  repuestos: {
    id: number;
    producto_nombre: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
  }[];
  productosOptions: SelectOption[];
  nombreSistema: string;
  simboloMoneda: string;
}

const ESTADOS = [
  { key: "pendiente", label: "Pendiente", icon: "fa-clock" },
  { key: "diagnostico", label: "En Diagnóstico", icon: "fa-stethoscope" },
  { key: "reparado", label: "Reparado", icon: "fa-wrench" },
  { key: "entregado", label: "Entregado", icon: "fa-circle-check" },
];

const BADGE_STYLE: Record<string, string> = {
  pendiente: "bg-amber-100 text-amber-800 border-amber-300",
  diagnostico: "bg-cyan-100 text-cyan-800 border-cyan-300",
  reparado: "bg-blue-100 text-blue-800 border-blue-300",
  entregado: "bg-emerald-100 text-emerald-800 border-emerald-300",
  cancelado: "bg-red-100 text-red-700 border-red-300",
};

export default function OrdenDetalleClient({
  orden,
  repuestos,
  productosOptions,
  nombreSistema,
  simboloMoneda,
}: OrdenDetalleProps) {
  const router = useRouter();
  const [diagnostico, setDiagnostico] = useState(orden.observaciones_tecnicas);
  const [productoId, setProductoId] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [manoObra, setManoObra] = useState(String(orden.costo_mano_obra));
  const [repuestosList, setRepuestosList] = useState(repuestos);
  const [productosOpts, setProductosOpts] = useState(productosOptions);
  const [totalOrden, setTotalOrden] = useState(orden.total);
  const [prevProps, setPrevProps] = useState({
    repuestos,
    productosOptions,
    total: orden.total,
  });
  const [busyAction, setBusyAction] = useState<
    null | "estado" | "diagnostico" | "repuesto_add" | "repuesto_del" | "mano_obra"
  >(null);
  const busy = busyAction !== null;

  if (
    prevProps.repuestos !== repuestos ||
    prevProps.productosOptions !== productosOptions ||
    prevProps.total !== orden.total
  ) {
    setPrevProps({
      repuestos,
      productosOptions,
      total: orden.total,
    });
    setRepuestosList(repuestos);
    setProductosOpts(productosOptions);
    setTotalOrden(orden.total);
  }

  const isLocked = isFinalOrdenEstado(orden.estado);
  const ticketNum = String(orden.id).padStart(4, "0");
  const cleanPhone = orden.cliente_telefono.replace(/[^0-9]/g, "");
  const vehiculoDesc = [orden.equipo_tipo, orden.equipo_marca, orden.equipo_modelo]
    .filter(Boolean)
    .join(" ");
  const waMsg = encodeURIComponent(
    buildWhatsAppOrdenMessage({
      nombreSistema,
      ticketNum,
      estado: orden.estado,
      clienteNombre: orden.cliente_nombre,
      vehiculoDesc,
      placa: orden.placa,
      fallaReportada: orden.falla_reportada,
      diagnostico,
      repuestos: repuestosList,
      manoObra: orden.costo_mano_obra,
      total: totalOrden,
      simboloMoneda,
    })
  );
  const waUrl = `https://wa.me/51${cleanPhone}?text=${waMsg}`;

  const subtotalRepuestos = repuestosList.reduce((acc, r) => acc + r.subtotal, 0);

  const aplicarRespuestaRepuestos = (data: {
    repuestos?: typeof repuestos;
    total?: number;
    producto_id?: number;
    stock_actual?: number;
  }) => {
    if (Array.isArray(data.repuestos)) {
      setRepuestosList(data.repuestos);
    }
    if (typeof data.total === "number") {
      setTotalOrden(data.total);
    }
    if (
      typeof data.producto_id === "number" &&
      typeof data.stock_actual === "number"
    ) {
      setProductosOpts((prev) =>
        prev.map((opt) =>
          Number(opt.value) === data.producto_id
            ? {
                ...opt,
                label: opt.label.replace(
                  /\(Stock:\s*\d+\)/,
                  `(Stock: ${data.stock_actual})`
                ),
              }
            : opt
        )
      );
    }
  };

  const notify = (type: "ok" | "err", text: string) => {
    if (type === "ok") alertaExito(text);
    else alertaError(text);
  };

  const cambiarEstado = async (nuevoEstado: string) => {
    if (nuevoEstado === orden.estado) return;
    if (nuevoEstado === "cancelado") {
      const ok = await confirmarAccion({
        titulo: "¿Anular esta orden?",
        texto: "Si tiene repuestos agregados, se devolverán automáticamente al inventario.",
        textoConfirmar: "Sí, anular orden",
        peligro: true,
      });
      if (!ok) return;
    } else {
      const label =
        ESTADOS.find((e) => e.key === nuevoEstado)?.label ?? nuevoEstado;
      const esEntregaCero = nuevoEstado === "entregado" && orden.total <= 0;
      const ok = await confirmarAccion({
        titulo: esEntregaCero
          ? `¿Entregar orden con total ${simboloMoneda}0.00?`
          : `¿Cambiar estado a ${label}?`,
        texto:
          nuevoEstado === "entregado"
            ? "Esta acción es definitiva: cerrará la orden y bloqueará la edición de diagnóstico, repuestos y mano de obra."
            : `La orden pasará al estado "${label}".`,
        textoConfirmar: "Sí, confirmar",
        peligro: esEntregaCero,
      });
      if (!ok) return;
    }
    setBusyAction("estado");
    mostrarCargando(
      nuevoEstado === "cancelado" ? "Anulando orden..." : "Actualizando estado...",
      "Guardando cambios en la orden."
    );
    try {
      const res = await fetch("/api/ordenes/estado", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orden.id, nuevo_estado: nuevoEstado }),
      });
      const data = await res.json();
      setBusyAction(null);
      if (res.ok) {
        notify(
          "ok",
          nuevoEstado === "cancelado"
            ? "Orden anulada y repuestos devueltos al inventario."
            : `Estado actualizado a ${nuevoEstado.toUpperCase()}.`
        );
        router.refresh();
      } else {
        notify("err", data.error || "No se pudo cambiar el estado.");
      }
    } catch {
      setBusyAction(null);
      notify("err", "Error de conexión al cambiar el estado.");
    }
  };

  const guardarDiagnostico = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("diagnostico");
    try {
      const res = await fetch("/api/ordenes/diagnostico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orden_id: orden.id, diagnostico }),
      });
      setBusyAction(null);
      if (res.ok) {
        notify("ok", "Diagnóstico técnico guardado correctamente.");
        router.refresh();
      } else {
        notify("err", "Error al guardar el diagnóstico.");
      }
    } catch {
      setBusyAction(null);
      notify("err", "Error de conexión al guardar el diagnóstico.");
    }
  };

  const agregarRepuesto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productoId) return;
    setBusyAction("repuesto_add");
    try {
      const res = await fetch("/api/ordenes/repuestos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orden_id: orden.id,
          producto_id: Number(productoId),
          cantidad: Number(cantidad),
        }),
      });
      const data = await res.json();
      setBusyAction(null);
      if (!res.ok) {
        notify("err", data.error || "No se pudo agregar el repuesto.");
      } else {
        aplicarRespuestaRepuestos(data);
        setProductoId("");
        setCantidad("1");
        notify("ok", "Repuesto agregado y descontado del inventario.");
        router.refresh();
      }
    } catch {
      setBusyAction(null);
      notify("err", "Error de conexión al agregar el repuesto.");
    }
  };

  const eliminarRepuesto = async (detalleId: number) => {
    const ok = await confirmarAccion({
      titulo: "¿Quitar repuesto?",
      texto: "El repuesto se devolverá al inventario.",
      textoConfirmar: "Sí, devolver",
      peligro: true,
    });
    if (!ok) return;
    setBusyAction("repuesto_del");
    mostrarCargando("Devolviendo repuesto...", "Actualizando orden e inventario.");
    try {
      const res = await fetch("/api/ordenes/repuestos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detalle_id: detalleId }),
      });
      const data = await res.json();
      setBusyAction(null);
      if (res.ok) {
        aplicarRespuestaRepuestos(data);
        notify("ok", "Repuesto devuelto al inventario.");
        router.refresh();
      } else {
        notify("err", data.error || "No se pudo eliminar el repuesto.");
      }
    } catch {
      setBusyAction(null);
      notify("err", "Error de conexión al eliminar el repuesto.");
    }
  };

  const guardarManoObra = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("mano_obra");
    try {
      const res = await fetch("/api/ordenes/mano-obra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orden_id: orden.id,
          costo_mano_obra: Number(manoObra || 0),
        }),
      });
      setBusyAction(null);
      if (res.ok) {
        notify("ok", "Costo de mano de obra actualizado.");
        router.refresh();
      } else {
        notify("err", "No se pudo actualizar la mano de obra.");
      }
    } catch {
      setBusyAction(null);
      notify("err", "Error de conexión al actualizar la mano de obra.");
    }
  };

  const descargarPdf = async () => {
    const ticket = `ORD-${ticketNum}`;
    mostrarCargando("Generando PDF...", `Descargando ${ticket}.pdf`);
    try {
      const res = await fetch(`/api/ordenes/pdf?id=${orden.id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notify("err", data.error || "No se pudo generar el PDF.");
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
      notify("ok", `PDF ${ticket}.pdf descargado.`);
    } catch {
      notify("err", "Error de conexión al descargar el PDF.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra superior de navegación y documentos */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ordenes"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-50"
        >
          <i className="fa-solid fa-arrow-left" /> Volver al listado
        </Link>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          {orden.cliente_telefono && (
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white no-underline shadow-sm hover:bg-emerald-700"
            >
              <i className="fa-brands fa-whatsapp" /> Notificar
            </a>
          )}

          <Link
            href={`/ordenes/etiqueta?id=${orden.id}`}
            target="_blank"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-sm font-semibold text-slate-900 no-underline shadow-sm hover:bg-amber-500"
          >
            <i className="fa-solid fa-tag" /> Etiqueta
          </Link>

          {(orden.estado === "reparado" || orden.estado === "entregado") && (
            <Link
              href={`/ordenes/garantia?id=${orden.id}`}
              target="_blank"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-sm font-semibold text-white no-underline shadow-sm hover:bg-cyan-700"
            >
              <i className="fa-solid fa-certificate" /> Garantía
            </Link>
          )}

          <button
            type="button"
            onClick={descargarPdf}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-600/80 bg-gradient-to-b from-rose-500 to-rose-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:from-rose-600 hover:to-rose-700"
          >
            <i className="fa-solid fa-file-pdf" /> Descargar PDF
          </button>

          <Link
            href={`/ordenes/imprimir?id=${orden.id}`}
            target="_blank"
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-800/80 bg-gradient-to-b from-slate-700 to-slate-800 px-3.5 py-2 text-sm font-semibold text-white no-underline shadow-sm transition-all hover:-translate-y-0.5 hover:from-slate-800 hover:to-slate-900 sm:col-span-1"
          >
            <i className="fa-solid fa-print" /> Imprimir Orden
          </Link>
        </div>
      </div>

      {/* ZONA 1: RESUMEN INFORMATIVO (SOLO LECTURA) + FLUJO DE ESTADO */}
      <div className="rounded-[20px] border-[1.5px] border-slate-200 bg-white p-4 shadow-sm md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xl font-extrabold text-slate-900">
              Orden #{ticketNum}
            </span>
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-bold uppercase ${
                BADGE_STYLE[orden.estado] ??
                "border-slate-200 bg-slate-100 text-slate-700"
              }`}
            >
              {orden.estado === "cancelado" ? "ANULADA" : orden.estado}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
              <i className="fa-solid fa-eye" /> Solo lectura · Datos de ingreso
            </span>
          </div>

          {/* Selector rápido de estado paso a paso */}
          <div className="flex flex-wrap items-center gap-1.5">
            {isLocked ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                <i className="fa-solid fa-lock" />
                {orden.estado === "cancelado"
                  ? "Orden Anulada (Estado final)"
                  : "Orden Entregada (Estado final cerrado)"}
              </span>
            ) : (
              <>
                <span className="mr-1 text-xs font-semibold text-slate-500">
                  Cambiar estado:
                </span>
                {ESTADOS.map((st) => {
                  const active = orden.estado === st.key;
                  const allowed = canTransitionOrden(orden.estado, st.key);
                  return (
                    <button
                      key={st.key}
                      type="button"
                      disabled={busy || active || !allowed}
                      onClick={() => cambiarEstado(st.key)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#ff5500] bg-[#ff5500] text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                      } disabled:cursor-default disabled:opacity-45`}
                    >
                      <i className={`fa-solid ${st.icon}`} />
                      {st.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => cambiarEstado("cancelado")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                >
                  <i className="fa-solid fa-ban" />
                  Anular Orden
                </button>
              </>
            )}
          </div>
        </div>

        {/* 3 columnas informativas: Vehículo, Cliente, Falla */}
        <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              <span>
                <i className="fa-solid fa-car-side mr-1.5 text-amber-500" />
                Vehículo
              </span>
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                {orden.placa || "S/P"}
              </span>
            </div>
            <div className="font-bold text-slate-900">
              {orden.equipo_tipo} {orden.equipo_marca}
            </div>
            <div className="text-xs text-slate-500">
              Modelo: {orden.equipo_modelo || "—"}
              {orden.anio ? ` (${orden.anio})` : ""}
              {orden.color ? ` · ${orden.color}` : ""}
            </div>
            {(orden.kilometraje || orden.nivel_combustible) && (
              <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-600">
                {orden.kilometraje && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-xs">
                    {orden.kilometraje.toLocaleString()} km
                  </span>
                )}
                {orden.nivel_combustible && (
                  <span className="rounded bg-white px-1.5 py-0.5 font-semibold shadow-xs">
                    Comb: {orden.nivel_combustible}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5">
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <i className="fa-solid fa-user mr-1.5 text-blue-600" />
              Cliente
            </div>
            <div className="font-bold text-slate-900">
              {orden.cliente_nombre}
            </div>
            <div className="text-xs text-slate-500">
              <i className="fa-solid fa-phone mr-1" />
              {orden.cliente_telefono || "Sin teléfono"}
              {orden.cliente_email ? ` · ${orden.cliente_email}` : ""}
            </div>
          </div>

          <div className="rounded-xl bg-red-50/60 p-3.5">
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
              <i className="fa-solid fa-triangle-exclamation mr-1.5" />
              Falla Reportada (Ingreso)
            </div>
            <p className="m-0 text-xs italic leading-relaxed text-slate-700">
              &ldquo;{orden.falla_reportada}&rdquo;
            </p>
          </div>
        </div>
      </div>

      {/* ZONA 2: ÁREA DE TRABAJO EDITABLE DEL TÉCNICO */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 1. Diagnóstico e Informe Mecánico (Editable) */}
        <div className="lg:col-span-5">
          <div className="h-full overflow-hidden rounded-[20px] border-2 border-cyan-500/30 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-cyan-100 bg-cyan-50/70 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-cyan-900">
                <i className="fa-solid fa-stethoscope text-cyan-600" />
                <span>1. Diagnóstico Mecánico</span>
              </div>
              {isLocked ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  <i className="fa-solid fa-lock mr-1" />{" "}
                  {orden.estado === "cancelado"
                    ? "Orden Anulada"
                    : "Orden Entregada"}
                </span>
              ) : (
                <span className="rounded-full bg-cyan-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <i className="fa-solid fa-pen mr-1" /> Editable
                </span>
              )}
            </div>

            <form onSubmit={guardarDiagnostico} className="space-y-3 p-5">
              <p className="m-0 text-xs text-slate-500">
                Anota aquí la inspección técnica, hallazgos o trabajos realizados en el vehículo.
              </p>
              <textarea
                rows={7}
                value={diagnostico}
                onChange={(e) => setDiagnostico(e.target.value)}
                disabled={isLocked}
                placeholder="Escriba aquí el diagnóstico mecánico detallado, inspección o tareas a realizar..."
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 p-3 text-sm text-slate-800 outline-none focus:border-cyan-600 focus:bg-white disabled:opacity-60"
              />
              {!isLocked && (
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-cyan-700 disabled:opacity-60"
                >
                  {busyAction === "diagnostico" ? (
                    <>
                      <i className="fa-solid fa-circle-notch fa-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-floppy-disk" />
                      <span>Guardar Diagnóstico</span>
                    </>
                  )}
                </button>
              )}
            </form>
          </div>
        </div>

        {/* 2. Repuestos, Mano de Obra y Total (Editable) */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-[20px] border-2 border-[#ff5500]/25 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-orange-100 bg-orange-50/60 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <i className="fa-solid fa-wrench text-[#ff5500]" />
                <span>2. Repuestos y Mano de Obra</span>
              </div>
              {isLocked ? (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  <i className="fa-solid fa-lock mr-1" />{" "}
                  {orden.estado === "cancelado"
                    ? "Orden Anulada"
                    : "Orden Entregada"}
                </span>
              ) : (
                <span className="rounded-full bg-[#ff5500] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <i className="fa-solid fa-pen mr-1" /> Editable
                </span>
              )}
            </div>

            {/* Buscador para agregar repuesto */}
            {!isLocked && (
              <form
                onSubmit={agregarRepuesto}
                className="border-b border-slate-100 bg-slate-50/70 p-4"
              >
                <div className="mb-1.5 text-xs font-semibold text-slate-600">
                  Agregar repuesto del inventario (descuenta stock automáticamente):
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex-1">
                    <SearchSelect
                      options={productosOpts}
                      value={productoId}
                      onChange={setProductoId}
                      placeholder="+ Buscar repuesto por nombre..."
                    />
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-center text-sm font-semibold outline-none focus:border-[#ff5500]"
                    title="Cantidad"
                  />
                  <button
                    type="submit"
                    disabled={busy || !productoId}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "repuesto_add" ? (
                      <>
                        <i className="fa-solid fa-circle-notch fa-spin" /> Agregando...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-plus" /> Agregar
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Tabla de repuestos */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr className="whitespace-nowrap md:whitespace-normal">
                    <th className="px-4 py-2.5">Concepto</th>
                    <th className="px-4 py-2.5 text-center">Cant.</th>
                    <th className="px-4 py-2.5 text-right">P. Unit</th>
                    <th className="px-4 py-2.5 text-right">Subtotal</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {repuestosList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-6 text-center text-xs text-slate-400"
                      >
                        Aún no hay repuestos agregados a esta orden.
                      </td>
                    </tr>
                  ) : (
                    repuestosList.map((rep) => (
                      <tr
                        key={rep.id}
                        className="whitespace-nowrap hover:bg-slate-50 md:whitespace-normal"
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-800">
                          {rep.producto_nombre}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {rep.cantidad}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {simboloMoneda}
                          {rep.precio_unitario.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {simboloMoneda}
                          {rep.subtotal.toFixed(2)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => eliminarRepuesto(rep.id)}
                              title="Quitar y devolver al inventario"
                              className="cursor-pointer rounded p-1 text-red-600 hover:bg-red-50"
                            >
                              <i className="fa-solid fa-trash" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mano de Obra con botón explícito + Totales */}
            <div className="border-t border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                <span>Subtotal Repuestos:</span>
                <span className="font-semibold text-slate-700">
                  {simboloMoneda}
                  {subtotalRepuestos.toFixed(2)}
                </span>
              </div>

              <form
                onSubmit={guardarManoObra}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <label className="text-sm font-bold text-slate-800">
                  Mano de Obra / Servicio:
                </label>
                {isLocked ? (
                  <span className="font-bold text-slate-900">
                    {simboloMoneda}
                    {orden.costo_mano_obra.toFixed(2)}
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
                      <span className="bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600">
                        {simboloMoneda}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={manoObra}
                        onChange={(e) => setManoObra(e.target.value)}
                        className="w-24 px-2.5 py-1.5 text-right text-sm font-semibold outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900 disabled:opacity-60"
                    >
                      {busyAction === "mano_obra" ? (
                        <>
                          <i className="fa-solid fa-circle-notch fa-spin mr-1" /> Guardando...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-check mr-1" /> Guardar
                        </>
                      )}
                    </button>
                  </div>
                )}
              </form>
            </div>

            <div className="flex items-center justify-between bg-slate-900 px-5 py-3.5 text-white">
              <span className="text-sm font-bold uppercase tracking-wider">
                Total de la Orden:
              </span>
              <span className="font-mono text-xl font-extrabold">
                {simboloMoneda}
                {totalOrden.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
