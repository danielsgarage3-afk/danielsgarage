import fs from "node:fs";
import path from "node:path";
import { prisma } from "./prisma";

export interface SistemaConfig {
  id: number;
  nombre_sistema: string;
  moneda: string;
  simbolo_moneda: string;
  impuesto: number;
  telefono: string;
  email: string;
  direccion: string;
  logo: string | null;
  terminos_orden: string | null;
  mensaje_ticket: string;
}

const DEFAULT_CONFIG: SistemaConfig = {
  id: 1,
  nombre_sistema: "Taller Pro",
  moneda: "USD",
  simbolo_moneda: "$",
  impuesto: 15,
  telefono: "",
  email: "",
  direccion: "",
  logo: null,
  terminos_orden: null,
  mensaje_ticket: "¡Gracias por su preferencia!",
};

export function resolveLogoUrl(logo: string | null | undefined): string | null {
  if (!logo) return null;
  const filePath = path.join(process.cwd(), "public", "uploads", "logo", logo);
  if (fs.existsSync(filePath)) {
    return `/uploads/logo/${logo}`;
  }
  return null;
}

export function resolveFaviconUrl(): string | null {
  const dir = path.join(process.cwd(), "public", "uploads", "favicon");
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => !f.startsWith("."));
  if (files.length === 0) return null;
  return `/uploads/favicon/${files[0]}`;
}

export async function obtenerConfiguracion(): Promise<SistemaConfig> {
  try {
    const config = await prisma.configuracion.findFirst({
      orderBy: { id: "asc" },
    });
    if (!config) return DEFAULT_CONFIG;
    return {
      id: config.id,
      nombre_sistema: config.nombre_sistema || "Taller Pro",
      moneda: config.moneda || "PEN",
      simbolo_moneda: config.simbolo_moneda || "S/",
      impuesto: config.impuesto ? Number(config.impuesto) : 18,
      telefono: config.telefono || "",
      email: config.email || "",
      direccion: config.direccion || "",
      logo: config.logo ?? null,
      terminos_orden: config.terminos_orden ?? null,
      mensaje_ticket: config.mensaje_ticket || "¡Gracias por su preferencia!",
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}
