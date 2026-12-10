import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  saveOptimizedImage,
  saveOptimizedFavicon,
  clearUploadedDir,
  deleteUploadedImage,
} from "@/lib/imageUpload";

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  let nuevoLogo: string | null = null;
  let nuevoFavicon: string | null = null;
  try {
    const formData = await request.formData();
    const nombre_sistema = String(formData.get("nombre_sistema") ?? "").trim();
    const moneda = String(formData.get("moneda") ?? "PEN").trim();
    const simbolo_moneda = String(formData.get("simbolo_moneda") ?? "S/").trim();
    const impuesto = Number(formData.get("impuesto") ?? 18);
    const telefono = String(formData.get("telefono") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const direccion = String(formData.get("direccion") ?? "").trim();
    const terminos_orden = String(formData.get("terminos_orden") ?? "").trim();
    const mensaje_ticket = String(formData.get("mensaje_ticket") ?? "").trim();
    const logoFile = formData.get("logo") as File | null;
    const removeLogo = String(formData.get("remove_logo") ?? "") === "1";
    const faviconFile = formData.get("favicon") as File | null;
    const removeFavicon = String(formData.get("remove_favicon") ?? "") === "1";

    if (!nombre_sistema) {
      return NextResponse.json(
        { error: "El nombre del sistema es obligatorio." },
        { status: 400 }
      );
    }

    const actual = await prisma.configuracion.findFirst({
      orderBy: { id: "asc" },
    });

    nuevoLogo = removeLogo
      ? null
      : await saveOptimizedImage(logoFile, {
          subdir: "logo",
          prefix: "logo",
          maxWidth: 512,
          maxHeight: 512,
          quality: 85,
        });

    nuevoFavicon = removeFavicon
      ? null
      : await saveOptimizedFavicon(faviconFile);

    if (actual) {
      await prisma.configuracion.update({
        where: { id: actual.id },
        data: {
          nombre_sistema,
          moneda,
          simbolo_moneda,
          impuesto,
          telefono,
          email,
          direccion,
          terminos_orden: terminos_orden || null,
          mensaje_ticket,
          updated_at: new Date(),
          ...(removeLogo ? { logo: null } : nuevoLogo ? { logo: nuevoLogo } : {}),
          ...(removeFavicon
            ? { favicon: null }
            : nuevoFavicon
              ? { favicon: nuevoFavicon }
              : {}),
        },
      });
    } else {
      await prisma.configuracion.create({
        data: {
          nombre_sistema,
          moneda,
          simbolo_moneda,
          impuesto,
          telefono,
          email,
          direccion,
          terminos_orden: terminos_orden || null,
          mensaje_ticket,
          logo: nuevoLogo,
          favicon: nuevoFavicon,
        },
      });
    }

    if (removeFavicon) {
      clearUploadedDir("favicon");
    }

    if ((removeLogo || nuevoLogo) && actual?.logo && actual.logo !== nuevoLogo) {
      deleteUploadedImage("logo", actual.logo);
    }

    return NextResponse.json({
      ok: true,
      logo: removeLogo ? null : nuevoLogo ?? actual?.logo ?? null,
      favicon: removeFavicon ? null : nuevoFavicon ?? actual?.favicon ?? null,
    });
  } catch (err) {
    deleteUploadedImage("logo", nuevoLogo);
    const msg = err instanceof Error ? err.message : "";
    if (msg === "IMAGE_TOO_LARGE") {
      return NextResponse.json(
        { error: "El logo supera el tamaño máximo permitido (10 MB)." },
        { status: 400 }
      );
    }
    if (msg === "INVALID_IMAGE_TYPE") {
      return NextResponse.json(
        { error: "Formato de imagen no válido. Usa JPG, PNG, WebP, GIF o AVIF." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Error al guardar la configuración." },
      { status: 500 }
    );
  }
}
