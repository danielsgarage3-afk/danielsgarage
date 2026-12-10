"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface LoginFormProps {
  nombreSistema: string;
  logoUrl: string | null;
}

export default function LoginForm({ nombreSistema, logoUrl }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Usuario o contraseña incorrectos.");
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
        {/* Escudo / Logo del Taller */}
        <div className="mb-5 flex justify-center">
          <div className="relative flex h-[72px] w-[72px] items-center justify-center">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={nombreSistema}
                className="max-h-[68px] max-w-[68px] rounded-[14px] border border-[#ff6a00]/30 bg-white/5 object-contain p-1 drop-shadow-[0_4px_14px_rgba(255,106,0,0.45)]"
              />
            ) : (
              <svg
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-full w-full drop-shadow-[0_4px_14px_rgba(255,106,0,0.35)]"
              >
                <path
                  d="M50 10L82 22V50C82 70 68 86 50 92C32 86 18 70 18 50V22L50 10Z"
                  fill="rgba(24, 34, 54, 0.8)"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                />
                <circle cx="50" cy="50" r="14" fill="#FF5500" />
                <circle cx="50" cy="50" r="6" fill="#0B111E" />
                <path
                  d="M47 30H53V36H47V30ZM47 64H53V70H47V64ZM64 47H70V53H64V47ZM30 47H36V53H30V47Z"
                  fill="#FF5500"
                />
              </svg>
            )}
          </div>
        </div>

        <h2
          className="mb-1.5 text-center text-[1.68rem] font-bold tracking-[-0.3px] text-white"
          style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
        >
          Acceso de{" "}
          <span className="bg-gradient-to-br from-[#ff5500] to-[#ff8c00] bg-clip-text text-transparent">
            Administrador
          </span>
        </h2>
        <p className="mb-[30px] text-center text-[0.88rem] font-normal tracking-[0.2px] text-[#94a3b8]">
          Ingresa a tu cuenta para gestionar el taller
        </p>

        {error && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-[0.88rem] text-red-300">
            <i className="fa-solid fa-triangle-exclamation" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="input-group-dark group">
            <i className="fa-regular fa-envelope mr-3 text-[1.05rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type="email"
              name="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
            />
          </div>

          <div className="input-group-dark group">
            <i className="fa-solid fa-lock mr-3 text-[1.05rem] text-[#64748b] transition-colors group-focus-within:text-[#ff5500]" />
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              title="Ver contraseña"
              className="flex cursor-pointer items-center bg-transparent p-2 text-[1.05rem] text-[#64748b] transition-colors hover:text-[#cbd5e1]"
            >
              <i
                className={`fa-regular ${showPassword ? "fa-eye" : "fa-eye-slash"}`}
              />
            </button>
          </div>

          <label
            onClick={() => setRemember((prev) => !prev)}
            className="mb-[26px] flex cursor-pointer select-none items-center gap-2.5"
          >
            <div
              className={`flex h-[19px] w-[19px] items-center justify-center rounded-[6px] transition-all ${
                remember
                  ? "bg-[#ff5500] shadow-[0_2px_7px_rgba(255,106,0,0.35)]"
                  : "bg-white/10"
              }`}
            >
              {remember && (
                <i className="fa-solid fa-check text-[11px] font-black text-white" />
              )}
            </div>
            <span className="text-[0.88rem] font-medium text-[#cbd5e1]">
              Recordarme
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-submit-orange"
          >
            <span>
              {loading ? (
                <i className="fa-solid fa-circle-notch fa-spin" />
              ) : (
                <i className="fa-solid fa-arrow-right-to-bracket" />
              )}
            </span>
            <span>{loading ? "Iniciando sesión..." : "Iniciar sesión"}</span>
          </button>
        </form>

        <div className="mt-7 flex items-center justify-center gap-2 text-[0.82rem] font-medium text-[#94a3b8]">
          <i className="fa-solid fa-lock text-[0.95rem] text-[#38bdf8]" />
          <span>Sistema seguro y protegido</span>
        </div>
      </div>
    </div>
  );
}
