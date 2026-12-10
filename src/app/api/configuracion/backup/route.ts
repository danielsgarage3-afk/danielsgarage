import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { getVerifiedSessionUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

function escapeSql(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number" || typeof val === "bigint") return String(val);
  if (Prisma.Decimal.isDecimal(val)) return val.toString();
  if (val instanceof Date) return `'${val.toISOString()}'`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

function buildInserts(table: string, rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return `-- Tabla ${table}: sin registros\n\n`;
  const cols = Object.keys(rows[0]);
  const colList = cols.join(", ");
  const lines = rows.map(
    (r) =>
      `INSERT INTO ${table} (${colList}) VALUES (${cols
        .map((col) => escapeSql(r[col]))
        .join(", ")});`
  );
  return `-- Tabla: ${table} (${rows.length} registros)\n${lines.join("\n")}\n\n`;
}

const TABLES_WITH_SERIAL_ID = [
  "clientes",
  "vehiculos",
  "configuracion",
  "usuarios",
  "productos",
  "ordenes_servicio",
  "orden_repuestos",
  "historial_ordenes",
  "gastos",
  "kardex",
  "ventas",
  "detalle_ventas",
] as const;

function buildSequenceResets(): string {
  const lines = TABLES_WITH_SERIAL_ID.map(
    (table) =>
      `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), (SELECT COUNT(*) > 0 FROM ${table}));`
  );
  return `-- Sincronización de secuencias SERIAL\n${lines.join("\n")}\n`;
}

export async function POST(request: NextRequest) {
  const user = await getVerifiedSessionUser();
  if (!user || user.rol !== "admin") {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword ?? "");

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Debes ingresar tu contraseña actual para descargar el respaldo." },
        { status: 400 }
      );
    }

    const dbUser = await prisma.usuario.findUnique({
      where: { id: user.id },
      select: { password: true, estado: true, rol: true },
    });

    if (!dbUser || dbUser.estado === 0 || dbUser.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const normalizedHash = dbUser.password.startsWith("$2y$")
      ? "$2a$" + dbUser.password.slice(4)
      : dbUser.password;
    const isValid = dbUser.password.startsWith("$2")
      ? await bcrypt.compare(currentPassword, normalizedHash)
      : currentPassword === dbUser.password;

    if (!isValid) {
      return NextResponse.json(
        { error: "Contraseña incorrecta. No se autorizó la descarga del respaldo." },
        { status: 401 }
      );
    }

    const [
      clientes,
      vehiculos,
      configuracion,
      usuarios,
      productos,
      ordenes,
      ordenRepuestos,
      historialOrdenes,
      gastos,
      kardex,
      ventas,
      detalleVentas,
    ] = await prisma.$transaction(async (tx) => {
      return Promise.all([
        tx.cliente.findMany({ orderBy: { id: "asc" } }),
        tx.vehiculo.findMany({ orderBy: { id: "asc" } }),
        tx.configuracion.findMany({ orderBy: { id: "asc" } }),
        tx.usuario.findMany({ orderBy: { id: "asc" } }),
        tx.producto.findMany({ orderBy: { id: "asc" } }),
        tx.ordenServicio.findMany({ orderBy: { id: "asc" } }),
        tx.ordenRepuesto.findMany({ orderBy: { id: "asc" } }),
        tx.historialOrden.findMany({ orderBy: { id: "asc" } }),
        tx.gasto.findMany({ orderBy: { id: "asc" } }),
        tx.kardex.findMany({ orderBy: { id: "asc" } }),
        tx.venta.findMany({ orderBy: { id: "asc" } }),
        tx.detalleVenta.findMany({ orderBy: { id: "asc" } }),
      ]);
    });

    const now = new Date().toISOString();
    let sql = `-- Respaldo PostgreSQL - Sistema Taller\n`;
    sql += `-- Generado: ${now}\n`;
    sql += `-- Requiere que las tablas ya existan en la base destino (prisma db push / init.sql)\n\n`;
    sql += `BEGIN;\n\n`;
    sql += buildInserts("clientes", clientes as unknown as Record<string, unknown>[]);
    sql += buildInserts("vehiculos", vehiculos as unknown as Record<string, unknown>[]);
    sql += buildInserts("configuracion", configuracion as unknown as Record<string, unknown>[]);
    sql += buildInserts("usuarios", usuarios as unknown as Record<string, unknown>[]);
    sql += buildInserts("productos", productos as unknown as Record<string, unknown>[]);
    sql += buildInserts("ordenes_servicio", ordenes as unknown as Record<string, unknown>[]);
    sql += buildInserts("orden_repuestos", ordenRepuestos as unknown as Record<string, unknown>[]);
    sql += buildInserts("historial_ordenes", historialOrdenes as unknown as Record<string, unknown>[]);
    sql += buildInserts("gastos", gastos as unknown as Record<string, unknown>[]);
    sql += buildInserts("kardex", kardex as unknown as Record<string, unknown>[]);
    sql += buildInserts("ventas", ventas as unknown as Record<string, unknown>[]);
    sql += buildInserts("detalle_ventas", detalleVentas as unknown as Record<string, unknown>[]);
    sql += buildSequenceResets();
    sql += `\nCOMMIT;\n`;

    const dateTag = now.slice(0, 10);
    return new NextResponse(sql, {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="backup_taller_${dateTag}.sql"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Error al generar respaldo." },
      { status: 500 }
    );
  }
}
