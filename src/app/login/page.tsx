import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerConfiguracion, resolveLogoUrl } from "@/lib/config";
import { needsInitialSetup } from "@/lib/setup";
import LoginForm from "./LoginForm";
import "./login.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);
  return {
    title: `Acceso de Administrador - ${sistema.nombre_sistema}`,
    ...(logoUrl ? { icons: { icon: logoUrl, apple: logoUrl } } : {}),
  };
}

export default async function LoginPage() {
  if (await needsInitialSetup()) {
    redirect("/setup");
  }

  const sistema = await obtenerConfiguracion();
  const logoUrl = resolveLogoUrl(sistema.logo);

  const brandWords = sistema.nombre_sistema.trim().split(/\s+/, 2);
  const firstWord = brandWords[0] || "Taller";
  const secondWord = brandWords[1] || "Pro";

  return (
    <div className="login-wrapper">
      <div className="login-bg-layer" />
      <div className="login-brand-vignette" />

      <div className="login-content-container">
        {/* LADO IZQUIERDO: Branding, Logo y Módulos */}
        <div className="login-brand-section">
          <div>
            <div className="flex items-center gap-[18px]">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={sistema.nombre_sistema}
                  className="max-h-[85px] max-w-[85px] rounded-xl bg-white/5 object-contain p-1 drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)]"
                />
              ) : (
                <svg
                  className="h-[78px] w-[78px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)]"
                  viewBox="0 0 100 100"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M43 14H57V22C59.5 22.7 61.8 23.7 64 25L70.5 19L80.4 28.9L74.4 35.4C75.7 37.6 76.7 39.9 77.4 42.4H85.4V56.4H77.4C76.7 58.9 75.7 61.2 74.4 63.4L80.4 69.9L70.5 79.8L64 73.8C61.8 75.1 59.5 76.1 57 76.8V84.8H43V76.8C40.5 76.1 38.2 75.1 36 73.8L29.5 79.8L19.6 69.9L25.6 63.4C24.3 61.2 23.3 58.9 22.6 56.4H14.6V42.4H22.6C23.3 39.9 24.3 37.6 25.6 35.4L19.6 28.9L29.5 19L36 25C38.2 23.7 40.5 22.7 43 22V14Z"
                    fill="#FF5500"
                  />
                  <circle cx="50" cy="49" r="21" fill="#090D16" />
                  <path
                    d="M26 50C26 47 34 40 50 40C66 40 74 47 74 50L77 56H23L26 50Z"
                    fill="#FFFFFF"
                  />
                  <path
                    d="M30 49L35 43H65L70 49H30Z"
                    fill="#090D16"
                  />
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
              )}

              <div>
                <div className="flex flex-nowrap items-baseline gap-2.5">
                  <h1
                    className="m-0 text-[2.2rem] font-extrabold uppercase leading-none tracking-[0.5px] text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)]"
                    style={{
                      fontFamily: "var(--font-outfit), 'Outfit', sans-serif",
                    }}
                  >
                    {firstWord}
                  </h1>
                  <h2
                    className="m-0 text-[2.2rem] font-extrabold uppercase leading-none tracking-[0.5px] text-[#ff5500] drop-shadow-[0_3px_14px_rgba(0,0,0,0.95)]"
                    style={{
                      fontFamily: "var(--font-outfit), 'Outfit', sans-serif",
                    }}
                  >
                    {secondWord}
                  </h2>
                </div>
                <div className="mt-[5px] text-[0.8rem] font-bold uppercase tracking-[4px] text-[#cbd5e1] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  Sistema de Gestión
                </div>
              </div>
            </div>

            <p className="mt-[25px] text-[1.1rem] font-medium tracking-[0.2px] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              Control total de tu taller desde un solo lugar
            </p>
          </div>

          <div>
            <div className="login-features-grid">
              <div className="login-feature-box">
                <i className="fa-solid fa-chart-column mb-2 inline-block text-[1.55rem] text-[#ff5500]" />
                <div className="text-[0.76rem] font-semibold leading-[1.25] text-[#e2e8f0]">
                  Órdenes
                  <br />
                  de trabajo
                </div>
              </div>
              <div className="login-feature-box">
                <i className="fa-solid fa-users mb-2 inline-block text-[1.55rem] text-[#ff5500]" />
                <div className="text-[0.76rem] font-semibold leading-[1.25] text-[#e2e8f0]">
                  Clientes
                  <br />y vehículos
                </div>
              </div>
              <div className="login-feature-box">
                <i className="fa-solid fa-box-open mb-2 inline-block text-[1.55rem] text-[#ff5500]" />
                <div className="text-[0.76rem] font-semibold leading-[1.25] text-[#e2e8f0]">
                  Inventario
                  <br />
                  de repuestos
                </div>
              </div>
              <div className="login-feature-box">
                <i className="fa-solid fa-gear mb-2 inline-block text-[1.55rem] text-[#ff5500]" />
                <div className="text-[0.76rem] font-semibold leading-[1.25] text-[#e2e8f0]">
                  Reportes
                  <br />y estadísticas
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-[0.76rem] font-extrabold tracking-[2.5px] text-[#e2e8f0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              <div className="h-[3px] w-[34px] rounded-[2px] bg-[#ff5500] shadow-[0_0_10px_rgba(255,106,0,0.8)]" />
              <span>ADMINISTRACIÓN &nbsp;|&nbsp; CONTROL &nbsp;|&nbsp; CRECIMIENTO</span>
            </div>
          </div>
        </div>

        {/* LADO DERECHO: Tarjeta de Acceso con Borde Giratorio */}
        <div className="login-section">
          <LoginForm
            nombreSistema={sistema.nombre_sistema}
            logoUrl={logoUrl}
          />
        </div>
      </div>
    </div>
  );
}
