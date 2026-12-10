"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  mostrarCargando,
  cerrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

interface AdminCredentialsCardProps {
  initialNombre: string;
  initialEmail: string;
}

export default function AdminCredentialsCard({
  initialNombre,
  initialEmail,
}: AdminCredentialsCardProps) {
  const router = useRouter();
  const [nombre, setNombre] = useState(initialNombre);
  const [email, setEmail] = useState(initialEmail);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const checks = {
    minLength: newPassword.length >= 8,
    hasUpper: /[A-Z]/.test(newPassword),
    hasLower: /[a-z]/.test(newPassword),
    hasNumber: /[0-9]/.test(newPassword),
    hasSymbol: /[^A-Za-z0-9]/.test(newPassword),
  };
  const wantsPasswordChange = newPassword.length > 0 || confirmPassword.length > 0;
  const allChecksPassed = Object.values(checks).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword) {
      alertaError("Ingresa tu contraseña actual para autorizar el cambio.");
      return;
    }

    if (wantsPasswordChange) {
      if (!allChecksPassed) {
        alertaError("La nueva contraseña debe cumplir con todos los requisitos de seguridad.");
        return;
      }
      if (newPassword !== confirmPassword) {
        alertaError("La nueva contraseña y su confirmación no coinciden.");
        return;
      }
    }

    setLoading(true);
    mostrarCargando(
      "Actualizando credenciales...",
      "Validando seguridad y renovando tu sesión."
    );

    try {
      const res = await fetch("/api/configuracion/credenciales", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          email,
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const data = await res.json();
      cerrarCargando();

      if (!res.ok) {
        alertaError(data.error || "No se pudieron actualizar las credenciales.");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        await alertaExito(
          "Credenciales actualizadas. Tus datos de acceso se guardaron correctamente y las sesiones anteriores fueron cerradas por seguridad."
        );
        router.refresh();
      }
    } catch {
      cerrarCargando();
      alertaError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-100 bg-white shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-6 py-4">
            <h2 className="m-0 flex items-center gap-2.5 text-[1.02rem] font-bold text-slate-900">
              <i className="fa-solid fa-user-shield text-[1.1rem] text-[#ff5500]" />
              <span>Seguridad y Credenciales del Administrador</span>
            </h2>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
              <i className="fa-solid fa-lock mr-1" />
              Sesión protegida
            </span>
          </div>

          <div className="p-6">
            <p className="mb-5 text-xs leading-relaxed text-slate-500">
              Cambia el nombre, el correo/usuario de acceso o la contraseña del administrador en cualquier momento. Al guardar, se cerrarán automáticamente las sesiones abiertas en otros dispositivos.
            </p>

            <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[0.8rem] font-bold text-slate-700">
                  Nombre del Administrador *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Daniel García"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[0.8rem] font-bold text-slate-700">
                  Usuario / Correo Electrónico de Acceso *
                </label>
                <input
                  type="email"
                  required
                  maxLength={100}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@tudominio.com"
                  autoComplete="username"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="mb-1.5 block text-[0.8rem] font-bold text-slate-700">
                Contraseña Actual (Obligatoria para guardar cambios) *
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña actual"
                  autoComplete="current-password"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                >
                  <i className={`fa-regular ${showCurrent ? "fa-eye" : "fa-eye-slash"}`} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[0.8rem] font-bold text-slate-700">
                  Nueva Contraseña <span className="font-normal text-slate-400">(opcional)</span>
                </label>
                <div className="relative">
                  <input
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Dejar vacío para mantener la actual"
                    autoComplete="new-password"
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                  >
                    <i className={`fa-regular ${showNew ? "fa-eye" : "fa-eye-slash"}`} />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[0.8rem] font-bold text-slate-700">
                  Confirmar Nueva Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la nueva contraseña"
                    autoComplete="new-password"
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-10 text-[0.92rem] text-slate-800 outline-none transition focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                  >
                    <i className={`fa-regular ${showConfirm ? "fa-eye" : "fa-eye-slash"}`} />
                  </button>
                </div>
              </div>
            </div>

            {wantsPasswordChange && (
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
                <CredReq ok={checks.minLength} label="8+ caracteres" />
                <CredReq ok={checks.hasUpper} label="Mayúscula (A-Z)" />
                <CredReq ok={checks.hasLower} label="Minúscula (a-z)" />
                <CredReq ok={checks.hasNumber} label="Número (0-9)" />
                <CredReq ok={checks.hasSymbol} label="Símbolo (!@#$)" />
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-[0.88rem] font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
              >
                <i className="fa-solid fa-key text-[#ff5500]" />
                <span>{loading ? "Actualizando..." : "Actualizar Credenciales"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

function CredReq({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-1.5 font-medium ${ok ? "text-emerald-600" : "text-slate-400"}`}>
      <i className={`fa-solid ${ok ? "fa-circle-check" : "fa-circle"} text-[10px]`} />
      <span>{label}</span>
    </div>
  );
}
