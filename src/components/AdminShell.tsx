"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/auth";

interface AdminShellProps {
  user: SessionUser;
  nombreSistema: string;
  logoUrl: string | null;
  children: React.ReactNode;
}

const MAIN_NAV = [
  { href: "/", label: "Dashboard", icon: "fa-solid fa-table-cells-large", exact: true },
  { href: "/ordenes", label: "Órdenes", icon: "fa-regular fa-clipboard", exact: false },
  { href: "/clientes", label: "Clientes", icon: "fa-solid fa-users", exact: false },
  { href: "/vehiculos", label: "Vehículos", icon: "fa-solid fa-car", exact: false },
  { href: "/productos", label: "Inventario", icon: "fa-solid fa-box-archive", exact: false },
  { href: "/ventas", label: "Ventas", icon: "fa-solid fa-cart-shopping", exact: false },
];

const ADMIN_NAV = [
  { href: "/gastos", label: "Gastos", icon: "fa-regular fa-money-bill-1" },
  { href: "/reportes", label: "Reportes", icon: "fa-solid fa-chart-pie" },
  { href: "/usuarios", label: "Personal", icon: "fa-regular fa-user" },
  { href: "/configuracion", label: "Configuración", icon: "fa-solid fa-gear" },
];

const SIDEBAR_STORAGE_KEY = "taller_sidebar_collapsed";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("taller-sidebar-toggle", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("taller-sidebar-toggle", callback);
  };
}

function getSidebarSnapshot(): boolean {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
}

function getSidebarServerSnapshot(): boolean {
  return false;
}

/**
 * Renders the configured business logo or the default Taller Pro gear-car mark.
 */
function BrandLogoMark({
  logoUrl,
  imgClass,
  svgClass,
}: {
  logoUrl: string | null;
  imgClass: string;
  svgClass: string;
}) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="Logo"
        className={`${imgClass} shrink-0 rounded-lg object-contain drop-shadow-[0_2px_8px_rgba(255,106,0,0.4)]`}
      />
    );
  }
  return (
    <svg
      className={`${svgClass} shrink-0 drop-shadow-[0_2px_8px_rgba(255,106,0,0.5)]`}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M43 14H57V22C59.5 22.7 61.8 23.7 64 25L70.5 19L80.4 28.9L74.4 35.4C75.7 37.6 76.7 39.9 77.4 42.4H85.4V56.4H77.4C76.7 58.9 75.7 61.2 74.4 63.4L80.4 69.9L70.5 79.8L64 73.8C61.8 75.1 59.5 76.1 57 76.8V84.8H43V76.8C40.5 76.1 38.2 75.1 36 73.8L29.5 79.8L19.6 69.9L25.6 63.4C24.3 61.2 23.3 58.9 22.6 56.4H14.6V42.4H22.6C23.3 39.9 24.3 37.6 25.6 35.4L19.6 28.9L29.5 19L36 25C38.2 23.7 40.5 22.7 43 22V14Z"
        fill="#FF5500"
      />
      <circle cx="50" cy="49" r="21" fill="#060B14" />
      <path
        d="M26 50C26 47 34 40 50 40C66 40 74 47 74 50L77 56H23L26 50Z"
        fill="#FFFFFF"
      />
      <path d="M30 49L35 43H65L70 49H30Z" fill="#060B14" />
      <path
        d="M28 58C28 56.5 35 55 50 55C65 55 72 56.5 72 58L70 63H30L28 58Z"
        fill="#CBD5E1"
      />
      <circle cx="34" cy="63" r="5" fill="#FFFFFF" />
      <circle cx="34" cy="63" r="2.5" fill="#FF5500" />
      <circle cx="66" cy="63" r="5" fill="#FFFFFF" />
      <circle cx="66" cy="63" r="2.5" fill="#FF5500" />
      <path d="M22 69H78V72H22V69Z" fill="#FFFFFF" />
    </svg>
  );
}

export default function AdminShell({
  user,
  nombreSistema,
  logoUrl,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );
  const toggleCollapsed = () => {
    const next = !getSidebarSnapshot();
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    window.dispatchEvent(new Event("taller-sidebar-toggle"));
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const brandParts = nombreSistema.trim().split(/\s+/, 2);
  const firstWord = brandParts[0] || "Taller";
  const secondWord = brandParts[1];

  const initials =
    user.nombre.trim().slice(0, 2).toUpperCase() || "AD";
  const roleLabel =
    user.rol.charAt(0).toUpperCase() + user.rol.slice(1);

  const isActive = (href: string, exact = false) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* BARRA SUPERIOR MÓVIL / TABLET (oculto en PC >= 1024px) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#060b14] px-4 py-3 text-white shadow-md lg:hidden print:hidden">
        <Link href="/" className="flex items-center gap-2.5 no-underline">
          <BrandLogoMark
            logoUrl={logoUrl}
            imgClass="h-8 w-8"
            svgClass="h-8 w-8"
          />
          <span className="brand-text text-base">
            {firstWord}
            {secondWord && <span> {secondWord}</span>}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Abrir menú"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition hover:border-[#ff5500] hover:text-[#ff5500]"
        >
          <i className="fa-solid fa-bars text-base" />
        </button>
      </header>

      {/* BACKDROP MÓVIL / TABLET */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* SIDEBAR ULTRA-PREMIUM */}
      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""} ${
          mobileOpen ? "mobile-open" : ""
        }`}
      >
        {/* Botón cerrar en móvil/tablet */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
          className="absolute right-3 top-4 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 lg:hidden"
        >
          <i className="fa-solid fa-xmark" />
        </button>

        {/* Botón colapsar solo en escritorio (>= 1024px) */}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={collapsed ? "Expandir menú" : "Contraer menú"}
          className="absolute -right-3 top-7 z-20 hidden h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-700 bg-[#0d1525] text-[10px] text-slate-300 shadow-md transition hover:border-[#ff5500] hover:text-[#ff5500] lg:flex"
        >
          <i
            className={`fa-solid ${
              collapsed ? "fa-angles-right" : "fa-angles-left"
            }`}
          />
        </button>

        <div className="sidebar-content">
          {/* Brand Logo Dinámico */}
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center pb-6 pt-1.5 no-underline ${
              collapsed ? "lg:justify-center lg:px-0 gap-3 px-2" : "gap-3 px-2"
            }`}
          >
            <BrandLogoMark
              logoUrl={logoUrl}
              imgClass="max-h-[46px] max-w-[46px]"
              svgClass="h-[44px] w-[44px]"
            />
            {(!collapsed || mobileOpen) && (
              <div className={`brand-text ${collapsed ? "lg:hidden" : ""}`}>
                {firstWord}
                {secondWord && <span> {secondWord}</span>}
              </div>
            )}
          </Link>

          {/* Navigation Links */}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={item.label}
                  onClick={() => setMobileOpen(false)}
                  className={`sidebar-nav-link ${
                    isActive(item.href, item.exact) ? "active" : ""
                  }`}
                >
                  <i className={item.icon} />
                  <span className={collapsed ? "lg:hidden" : ""}>
                    {item.label}
                  </span>
                </Link>
              </li>
            ))}

            {user.rol === "admin" && (
              <>
                {collapsed ? (
                  <>
                    <div className="flex items-center gap-2 px-3.5 pb-2 pt-[22px] text-[0.7rem] font-extrabold uppercase tracking-[2px] text-[#475569] lg:hidden">
                      Administración
                    </div>
                    <hr className="my-2 hidden border-slate-700/60 lg:block" />
                  </>
                ) : (
                  <div className="flex items-center gap-2 px-3.5 pb-2 pt-[22px] text-[0.7rem] font-extrabold uppercase tracking-[2px] text-[#475569]">
                    Administración
                  </div>
                )}
                {ADMIN_NAV.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={item.label}
                      onClick={() => setMobileOpen(false)}
                      className={`sidebar-nav-link ${
                        isActive(item.href) ? "active" : ""
                      }`}
                    >
                      <i className={item.icon} />
                      <span className={collapsed ? "lg:hidden" : ""}>
                        {item.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </>
            )}
          </ul>
        </div>

        {/* USER PILL FOOTER */}
        <div className="relative z-[3] pt-[18px]" ref={dropdownRef}>
          {dropdownOpen && (
            <div className="absolute bottom-full left-0 right-0 mb-2 min-w-[210px] rounded-[14px] border border-[#ff6a00]/30 bg-[#0d1525] p-2 shadow-[0_10px_25px_rgba(0,0,0,0.7)]">
              <div className="flex items-center px-3 py-2 text-[0.85rem] font-semibold text-[#e2e8f0]">
                <i className="fa-solid fa-shield-halved mr-2 text-base text-amber-400" />
                <span>
                  Rol:&nbsp;<strong className="text-white">{roleLabel}</strong>
                </span>
              </div>
              <hr className="my-1 border-slate-600/30" />
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-[0.85rem] text-red-400 transition-colors hover:bg-red-500/15 hover:text-red-300"
              >
                <i className="fa-solid fa-arrow-right-from-bracket mr-2" />
                Cerrar Sesión
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            title={user.nombre}
            className={`flex w-full cursor-pointer items-center rounded-2xl border border-white/10 bg-[#0d1424]/85 text-white shadow-[0_4px_14px_rgba(0,0,0,0.35)] backdrop-blur-md transition-all hover:border-[#ff6a00]/40 hover:bg-[#121c30]/95 hover:shadow-[0_6px_18px_rgba(255,106,0,0.2)] ${
              collapsed
                ? "justify-between px-3.5 py-2 lg:justify-center lg:p-1.5"
                : "justify-between px-3.5 py-2"
            }`}
          >
            <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ff5500] to-[#ff7700] text-[0.78rem] font-extrabold text-white shadow-[0_2px_8px_rgba(255,85,0,0.5)]">
              {initials}
            </div>
            <div
              className={`flex flex-1 items-center overflow-hidden ${
                collapsed ? "lg:hidden" : ""
              }`}
            >
              <div className="flex-1 overflow-hidden px-2.5 text-left">
                <div className="truncate text-[0.88rem] font-semibold text-[#f1f5f9]">
                  {user.nombre}
                </div>
              </div>
              <i
                className={`fa-solid fa-chevron-down text-xs text-[#94a3b8] transition-transform ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
              />
            </div>
          </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className={`main-content-wrapper ${collapsed ? "collapsed" : ""}`}>
        <div className="w-full p-3.5 sm:p-5 lg:p-6">{children}</div>
      </main>
    </div>
  );
}
