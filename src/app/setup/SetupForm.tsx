"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface SetupFormProps {
  defaultNombreSistema: string;
}

export default function SetupForm({ defaultNombreSistema }: SetupFormProps) {
  const router = useRouter();
  const [nombreSistema, setNombreSistema] = useState(defaultNombreSistema || "Taller Pro");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };
  const allChecksPassed = Object.values(checks).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!allChecksPassed) {
      setError("La contraseña no cumple con todos los requisitos de seguridad.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreSistema,
          nombre,
          email,
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo completar la configuración inicial.");
        setLoading(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Error de conexión con el servidor.");
      setLoading(false);
    }
  };

  return (
    <div className="login-card-container">
      <div className="login-card">
        <div className="mb-4 flex justify-center">
          <div className="flex h-[60px] w-[60px] items-center justify-center rounded-2xl border border-[#ff6a00]/40 bg-[#ff5500]/15 text-[1.6rem] text-[#ff5500] shadow-[0_4px_18px_rgba(255,106,0,0.25)]">
            <i className="fa-solid fa-user-shield" />
          </div>
        </div>

        <h2
          className="mb-1 text-center text-[1.55rem] font-bold tracking-[-0.3px] text-white"
          style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
        >
          Configuración{" "}
          <span className="bg-gradient-to-br from-[#ff5500] to-[#ff8c00] bg-clip-text text-transparent">
            Inicial
          </span>
        </h2>
        <p className="mb-5 text-center text-[0.84rem] text-[#94a3b8]">
          Crea el usuario administrador principal para activar el sistema
        </p>

        {error && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-[0.85rem] text-red-300">
            <i className="fa-solid fa-triangle-exclamation shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group-dark group">
            <i className="fa-solid fa-building mr-3 text-[1rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type="text"
              placeholder="Nombre del taller / empresa"
              value={nombreSistema}
              onChange={(e) => setNombreSistema(e.target.value)}
              maxLength={100}
            />
          </div>

          <div className="input-group-dark group">
            <i className="fa-regular fa-user mr-3 text-[1rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type="text"
              placeholder="Nombre completo del administrador *"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              autoFocus
              maxLength={100}
            />
          </div>

          <div className="input-group-dark group">
            <i className="fa-regular fa-envelope mr-3 text-[1rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type="email"
              placeholder="Correo electrónico de acceso *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              maxLength={100}
            />
          </div>

          <div className="input-group-dark group">
            <i className="fa-solid fa-lock mr-3 text-[1rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Contraseña segura *"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              title="Ver contraseña"
              className="flex cursor-pointer items-center bg-transparent p-2 text-[1rem] text-[#64748b] transition-colors hover:text-[#cbd5e1]"
            >
              <i className={`fa-regular ${showPassword ? "fa-eye" : "fa-eye-slash"}`} />
            </button>
          </div>

          <div className="input-group-dark group">
            <i className="fa-solid fa-check-double mr-3 text-[1rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type={showConfirm ? "text" : "password"}
              placeholder="Confirmar contraseña *"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              title="Ver confirmación"
              className="flex cursor-pointer items-center bg-transparent p-2 text-[1rem] text-[#64748b] transition-colors hover:text-[#cbd5e1]"
            >
              <i className={`fa-regular ${showConfirm ? "fa-eye" : "fa-eye-slash"}`} />
            </button>
          </div>

          {/* Indicador de requisitos de contraseña */}
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[0.75rem]">
            <RequirementItem ok={checks.minLength} label="Mínimo 8 caracteres" />
            <RequirementItem ok={checks.hasUpper} label="Una mayúscula (A-Z)" />
            <RequirementItem ok={checks.hasLower} label="Una minúscula (a-z)" />
            <RequirementItem ok={checks.hasNumber} label="Un número (0-9)" />
            <RequirementItem ok={checks.hasSymbol} label="Un símbolo (!@#$)" />
          </div>

          <button type="submit" disabled={loading} className="btn-submit-orange">
            <span>
              {loading ? (
                <i className="fa-solid fa-circle-notch fa-spin" />
              ) : (
                <i className="fa-solid fa-shield-check" />
              )}
            </span>
            <span>{loading ? "Creando administrador..." : "Crear Administrador e Iniciar"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

function RequirementItem({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-1.5 ${ok ? "text-emerald-400" : "text-slate-400"}`}>
      <i className={`fa-solid ${ok ? "fa-circle-check" : "fa-circle"} text-[10px]`} />
      <span>{label}</span>
    </div>
  );
}
