import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import {
  saveOptimizedImage,
  deleteUploadedImage,
} from "@/lib/imageUpload";

function mapImageError(err: unknown): NextResponse | null {
  const msg = err instanceof Error ? err.message : "";
  if (msg === "IMAGE_TOO_LARGE") {
    return NextResponse.json(
      { error: "La imagen supera el tamaño máximo permitido (10 MB)." },
      { status: 400 }
    );
  }
  if (msg === "INVALID_IMAGE_TYPE") {
    return NextResponse.json(
      { error: "Formato de imagen no válido. Usa JPG, PNG, WebP, GIF o AVIF." },
      { status: 400 }
    );
  }
  return null;
}

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let imagen: string | null = null;
  try {
    const fd = await request.formData();
    const codigo = String(fd.get("codigo") ?? "").trim().toUpperCase();
    const nombre = String(fd.get("nombre") ?? "").trim();
    const categoria = String(fd.get("categoria") ?? "repuesto").trim();
    const stock = Math.max(0, Number(fd.get("stock") ?? 0));
    const precio_compra = Number(fd.get("precio_compra") ?? 0);
    const precio_venta = Number(fd.get("precio_venta") ?? 0);
    const imagenFile = fd.get("imagen") as File | null;

    if (!codigo || !nombre) {
      return NextResponse.json(
        { error: "Código y nombre son obligatorios." },
        { status: 400 }
      );
    }

    const duplicado = await prisma.producto.findFirst({
      where: { codigo: { equals: codigo, mode: "insensitive" } },
      select: { id: true },
    });
    if (duplicado) {
      return NextResponse.json(
        { error: `El código "${codigo}" ya está registrado en otro producto.` },
        { status: 400 }
      );
    }

    imagen = await saveOptimizedImage(imagenFile, {
      subdir: "productos",
      prefix: "prod",
      maxWidth: 800,
      maxHeight: 800,
      quality: 80,
    });

    await prisma.$transaction(async (tx) => {
      const prod = await tx.producto.create({
        data: {
          codigo,
          nombre,
          categoria,
          stock,
          precio_compra,
          precio_venta,
          imagen,
          estado: 1,
        },
      });

      if (stock > 0) {
        await tx.kardex.create({
          data: {
            producto_id: prod.id,
            usuario_id: user.id,
            tipo: "entrada",
            cantidad: stock,
            stock_anterior: 0,
            stock_actual: stock,
            motivo: "Stock inicial al crear producto",
          },
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    deleteUploadedImage("productos", imagen);
    const imgErr = mapImageError(err);
    if (imgErr) return imgErr;
    return NextResponse.json(
      { error: "Error al guardar el producto (verifica que el código no esté duplicado)." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let imagen: string | null = null;
  try {
    const fd = await request.formData();
    const id = Number(fd.get("id"));
    const codigo = String(fd.get("codigo") ?? "").trim().toUpperCase();
    const nombre = String(fd.get("nombre") ?? "").trim();
    const categoria = String(fd.get("categoria") ?? "repuesto").trim();
    const precio_compra = Number(fd.get("precio_compra") ?? 0);
    const precio_venta = Number(fd.get("precio_venta") ?? 0);
    const imagenFile = fd.get("imagen") as File | null;

    if (!id || !codigo || !nombre) {
      return NextResponse.json(
        { error: "Datos incompletos." },
        { status: 400 }
      );
    }

    const duplicado = await prisma.producto.findFirst({
      where: {
        codigo: { equals: codigo, mode: "insensitive" },
        NOT: { id },
      },
      select: { id: true },
    });
    if (duplicado) {
      return NextResponse.json(
        { error: `El código "${codigo}" ya está registrado en otro producto.` },
        { status: 400 }
      );
    }

    const actual = await prisma.producto.findUnique({
      where: { id },
      select: { imagen: true },
    });
    if (!actual) {
      return NextResponse.json(
        { error: "Producto no encontrado." },
        { status: 404 }
      );
    }

    imagen = await saveOptimizedImage(imagenFile, {
      subdir: "productos",
      prefix: "prod",
      maxWidth: 800,
      maxHeight: 800,
      quality: 80,
    });

    await prisma.producto.update({
      where: { id },
      data: {
        codigo,
        nombre,
        categoria,
        precio_compra,
        precio_venta,
        ...(imagen ? { imagen } : {}),
      },
    });

    if (imagen && actual.imagen && actual.imagen !== imagen) {
      deleteUploadedImage("productos", actual.imagen);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    deleteUploadedImage("productos", imagen);
    const imgErr = mapImageError(err);
    if (imgErr) return imgErr;
    return NextResponse.json(
      { error: "Error al actualizar el producto." },
      { status: 500 }
    );
  }
}
