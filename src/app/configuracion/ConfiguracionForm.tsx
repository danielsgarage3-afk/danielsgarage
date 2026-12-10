"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import type { SistemaConfig } from "@/lib/config";
import {
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

import AdminCredentialsCard from "./AdminCredentialsCard";

interface ConfiguracionFormProps {
  datos: SistemaConfig;
  logoUrl: string | null;
  faviconUrl: string | null;
  adminUser: {
    nombre: string;
    email: string;
  };
}

const MONEDAS_RAPIDAS = [
  { iso: "USD", symbol: "$", label: "USD ($)" },
  { iso: "PEN", symbol: "S/", label: "PEN (S/)" },
  { iso: "COP", symbol: "$", label: "COP ($)" },
  { iso: "MXN", symbol: "$", label: "MXN ($)" },
  { iso: "EUR", symbol: "€", label: "EUR (€)" },
];

export default function ConfiguracionForm({
  datos,
  logoUrl,
  faviconUrl,
  adminUser,
}: ConfiguracionFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);

  const [nombreSistema, setNombreSistema] = useState(datos.nombre_sistema);
  const [moneda, setMoneda] = useState(datos.moneda || "USD");
  const [simboloMoneda, setSimboloMoneda] = useState(datos.simbolo_moneda || "$");
  const [impuesto, setImpuesto] = useState(String(datos.impuesto ?? 18));
  const [telefono, setTelefono] = useState(datos.telefono || "");
  const [email, setEmail] = useState(datos.email || "");
  const [direccion, setDireccion] = useState(datos.direccion || "");
  const [terminosOrden, setTerminosOrden] = useState(datos.terminos_orden || "");
  const [mensajeTicket, setMensajeTicket] = useState(datos.mensaje_ticket || "");
  const [preview, setPreview] = useState<string | null>(logoUrl);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(faviconUrl);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [removeFavicon, setRemoveFavicon] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const quitarLogo = () => {
    setLogoFile(null);
    setPreview(null);
    setRemoveLogo(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleFaviconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFaviconFile(file);
    setRemoveFavicon(false);
    const reader = new FileReader();
    reader.onload = () => setFaviconPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const quitarFavicon = () => {
    setFaviconFile(null);
    setFaviconPreview(null);
    setRemoveFavicon(true);
    if (faviconInputRef.current) {
      faviconInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    mostrarCargando("Guardando configuración...", "Actualizando ajustes de la empresa.");

    try {
      const fd = new FormData();
      fd.append("nombre_sistema", nombreSistema);
      fd.append("moneda", moneda);
      fd.append("simbolo_moneda", simboloMoneda);
      fd.append("impuesto", impuesto);
      fd.append("telefono", telefono);
      fd.append("email", email);
      fd.append("direccion", direccion);
      fd.append("terminos_orden", terminosOrden);
      fd.append("mensaje_ticket", mensajeTicket);
      if (removeLogo) fd.append("remove_logo", "1");
      if (logoFile) fd.append("logo", logoFile);
      if (removeFavicon) fd.append("remove_favicon", "1");
      if (faviconFile) fd.append("favicon", faviconFile);

      const res = await fetch("/api/configuracion", {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        const err = await res.json();
        alertaError(err.error || "Error al actualizar.");
      } else {
        setLogoFile(null);
        setRemoveLogo(false);
        setFaviconFile(null);
        setRemoveFavicon(false);
        alertaExito("Datos y ajustes de empresa actualizados correctamente.");
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  const descargarBackup = async () => {
    const result = await Swal.fire({
      title: "Autorizar Respaldo SQL",
      text: "Por seguridad, ingresa tu contraseña actual de administrador para descargar la copia completa de la base de datos.",
      icon: "warning",
      input: "password",
      inputPlaceholder: "Contraseña actual del administrador",
      inputAttributes: {
        autocapitalize: "off",
        autocorrect: "off",
        autocomplete: "current-password",
      },
      showCancelButton: true,
      confirmButtonText: "Descargar Respaldo",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      inputValidator: (value) => {
        if (!value) {
          return "Debes ingresar tu contraseña actual.";
        }
        return null;
      },
    });

    if (!result.isConfirmed || !result.value) {
      return;
    }

    mostrarCargando(
      "Generando respaldo SQL...",
      "Verificando credenciales y exportando tablas de la base de datos."
    );
    try {
      const res = await fetch("/api/configuracion/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: result.value }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        cerrarCargando();
        alertaError(err.error || "No se pudo generar el respaldo SQL.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const fecha = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `backup_taller_${fecha}.sql`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      cerrarCargando();
      alertaExito("Respaldo SQL descargado correctamente.");
    } catch {
      cerrarCargando();
      alertaError("Error de conexión al generar el respaldo.");
    }
  };

  return (
    <div className="px-1 py-1.5">
      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:flex-wrap sm:gap-4">
        <div className="min-w-0">
          <h1
            className="mb-0 text-[1.15rem] font-extrabold leading-tight tracking-[-0.5px] text-slate-900 sm:mb-0.5 sm:text-[1.45rem] md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Configuración de Empresa
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Ajustes de marca, moneda fiscal, datos de contacto para comprobantes y respaldos
          </p>
        </div>

        <button
          type="submit"
          form="config-form"
          disabled={loading}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-sm"
        >
          {loading ? (
            <>
              <i className="fa-solid fa-circle-notch fa-spin" />
              <span>Guardando...</span>
            </>
          ) : (
            <>
              <i className="fa-solid fa-floppy-disk" />
              <span>Guardar Cambios</span>
            </>
          )}
        </button>
      </div>

      <form id="config-form" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Columna Izquierda */}
          <div className="space-y-6 lg:col-span-8">
            {/* 1. Identidad del Negocio */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
              <div className="border-b border-slate-100 bg-white px-6 py-4">
                <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
                  <i className="fa-solid fa-building text-[1.1rem] text-[#ff5500]" />
                  <span>Identidad del Negocio</span>
                </h2>
              </div>
              <div className="space-y-4 p-4 md:p-6">
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Nombre del Sistema / Empresa *
                  </label>
                  <input
                    type="text"
                    value={nombreSistema}
                    onChange={(e) => setNombreSistema(e.target.value)}
                    placeholder="Ej: Taller Pro"
                    required
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Selección Rápida de Moneda
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {MONEDAS_RAPIDAS.map((m) => {
                      const active =
                        moneda.toUpperCase() === m.iso &&
                        simboloMoneda === m.symbol;
                      return (
                        <button
                          key={m.iso}
                          type="button"
                          onClick={() => {
                            setMoneda(m.iso);
                            setSimboloMoneda(m.symbol);
                          }}
                          className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? "border-[#ff5500] bg-orange-50 text-[#ff5500]"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                      Moneda (Código ISO)
                    </label>
                    <input
                      type="text"
                      value={moneda}
                      onChange={(e) => setMoneda(e.target.value.toUpperCase())}
                      placeholder="Ej: USD"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] font-mono text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                      Símbolo de Moneda
                    </label>
                    <input
                      type="text"
                      value={simboloMoneda}
                      onChange={(e) => setSimboloMoneda(e.target.value)}
                      placeholder="Ej: $"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                      Impuesto General (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={impuesto}
                      onChange={(e) => setImpuesto(e.target.value)}
                      placeholder="Ej: 15"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Datos de Contacto */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
              <div className="border-b border-slate-100 bg-white px-6 py-4">
                <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
                  <i className="fa-solid fa-address-book text-[1.1rem] text-[#ff5500]" />
                  <span>Datos de Contacto (Para Documentos y PDF)</span>
                </h2>
              </div>
              <div className="space-y-4 p-4 md:p-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="Ej: +593 99 123 4567"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contacto@tallerpro.com"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Dirección Fiscal / Ubicación
                  </label>
                  <textarea
                    rows={2}
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    placeholder="Ej: Av. Amazonas y República, Quito"
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
              </div>
            </div>

            {/* 3. Textos en Documentos */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
              <div className="border-b border-slate-100 bg-white px-6 py-4">
                <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
                  <i className="fa-solid fa-file-contract text-[1.1rem] text-[#ff5500]" />
                  <span>Textos en Documentos y Comprobantes</span>
                </h2>
              </div>
              <div className="space-y-4 p-4 md:p-6">
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Términos y Condiciones (Orden de Servicio)
                  </label>
                  <textarea
                    rows={3}
                    value={terminosOrden}
                    onChange={(e) => setTerminosOrden(e.target.value)}
                    placeholder="Políticas de garantía, retiro de vehículos, inventario de taller, etc."
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Mensaje de Despedida (Comprobante / Ticket de Venta)
                  </label>
                  <input
                    type="text"
                    value={mensajeTicket}
                    onChange={(e) => setMensajeTicket(e.target.value)}
                    placeholder="Ej: ¡Gracias por confiar en nuestro servicio!"
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Columna Derecha */}
          <div className="space-y-6 lg:col-span-4">
            {/* Tarjeta Logo */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
              <div className="border-b border-slate-100 bg-white px-6 py-4">
                <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
                  <i className="fa-regular fa-image text-[1.1rem] text-[#ff5500]" />
                  <span>Logotipo del Negocio</span>
                </h2>
              </div>
              <div className="p-6 text-center">
                <div className="mb-3 flex h-[170px] items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4">
                  {preview ? (
                    <img
                      src={preview}
                      alt="Logo preview"
                      className="max-h-[140px] max-w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-400">
                      <i className="fa-regular fa-image text-2xl" />
                      <span className="text-xs font-medium">Sin Logo</span>
                    </div>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="mb-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <i className="fa-solid fa-upload text-slate-500" />
                    <span>{preview ? "Cambiar Logo" : "Subir Logo"}</span>
                  </button>
                  {preview && (
                    <button
                      type="button"
                      onClick={quitarLogo}
                      title="Quitar logotipo"
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  )}
                </div>
                <small className="block text-[0.72rem] text-slate-400">
                  Se optimiza automáticamente a WebP (máx. 512×512).
                </small>
              </div>
            </div>

            {/* Tarjeta Favicon */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
              <div className="border-b border-slate-100 bg-white px-6 py-4">
                <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
                  <i className="fa-solid fa-icons text-[1.05rem] text-[#ff5500]" />
                  <span>Favicon (Ícono de Pestaña)</span>
                </h2>
              </div>
              <div className="p-5">
                <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-2.5 text-white">
                  {faviconPreview ? (
                    <img
                      src={faviconPreview}
                      alt="Favicon preview"
                      className="h-5 w-5 shrink-0 rounded object-contain"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-700 text-[9px] font-bold text-slate-300">
                      N
                    </span>
                  )}
                  <span className="truncate text-xs font-medium text-slate-200">
                    {nombreSistema || "Sistema Taller"}
                  </span>
                </div>

                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFaviconChange}
                  className="hidden"
                />

                <div className="mb-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => faviconInputRef.current?.click()}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <i className="fa-solid fa-upload text-slate-500" />
                    <span>
                      {faviconPreview ? "Cambiar Favicon" : "Subir Favicon"}
                    </span>
                  </button>
                  {faviconPreview && (
                    <button
                      type="button"
                      onClick={quitarFavicon}
                      title="Quitar favicon"
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                    >
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  )}
                </div>
                <small className="block text-center text-[0.72rem] text-slate-400">
                  Se optimiza a PNG 64×64 y borra el anterior al reemplazar.
                </small>
              </div>
            </div>

            {/* Vista Previa en Vivo del Membrete */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-200 bg-white shadow-xs">
              <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <i className="fa-solid fa-eye mr-1.5 text-[#ff5500]" />
                  Vista Previa en Documentos
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  {preview ? (
                    <img
                      src={preview}
                      alt="Membrete"
                      className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-[#ff5500]">
                      {(nombreSistema || "T").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold uppercase text-slate-900">
                      {nombreSistema || "Nombre del Taller"}
                    </div>
                    <div className="truncate text-[10px] text-slate-500">
                      {direccion || "Dirección del taller"}
                    </div>
                    <div className="truncate text-[10px] text-slate-500">
                      {[telefono, email].filter(Boolean).join(" · ") ||
                        "Teléfono · Correo"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Zona de Seguridad */}
            <div className="overflow-hidden rounded-[20px] border-[1.5px] border-red-100 bg-white shadow-[0_10px_30px_-4px_rgba(239,68,68,0.06)]">
              <div className="border-b border-red-100 bg-red-50 px-6 py-4">
                <h2 className="m-0 flex items-center gap-2 text-[0.98rem] font-bold text-red-700">
                  <i className="fa-solid fa-shield-halved" />
                  <span>Zona de Seguridad</span>
                </h2>
              </div>
              <div className="p-6">
                <p className="mb-4 text-xs leading-relaxed text-slate-500">
                  Descarga una copia completa de tu base de datos (Ventas, Clientes, Productos, Órdenes, etc.) para respaldar la información de tu taller.
                </p>
                <button
                  type="button"
                  onClick={descargarBackup}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-red-300 bg-white px-4 py-2.5 text-[0.88rem] font-bold text-red-700 transition hover:-translate-y-0.5 hover:border-red-400 hover:bg-red-50"
                >
                  <i className="fa-solid fa-cloud-arrow-down" />
                  <span>Descargar Respaldo (.sql)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      <AdminCredentialsCard
        initialNombre={adminUser.nombre}
        initialEmail={adminUser.email}
      />
    </div>
  );
}
