import { prisma, withDbRetry } from "@/lib/prisma";

export interface MovimientoCajaRow extends Record<string, unknown> {
  id: string;
  fecha: string;
  tipo: "Ingreso Taller" | "Ingreso POS" | "Egreso";
  referencia: string;
  detalle: string;
  monto: number;
}

export interface GastoCategoriaRow extends Record<string, unknown> {
  categoria: string;
  cantidad: number;
  monto: number;
  porcentaje: number;
}

export interface OrdenPeriodoRow extends Record<string, unknown> {
  id: number;
  ticket: string;
  fecha: string;
  cliente: string;
  vehiculo: string;
  estado: string;
  mano_obra: number;
  repuestos: number;
  total: number;
}

export interface StockCriticoRow extends Record<string, unknown> {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  stock: number;
  precio_compra: number;
  precio_venta: number;
}

export interface TopProductoRow extends Record<string, unknown> {
  id: number;
  codigo: string;
  nombre: string;
  unidades: number;
  ingresos: number;
}

export interface TopClienteRow extends Record<string, unknown> {
  id: number;
  nombre: string;
  telefono: string;
  ordenes_count: number;
  ventas_count: number;
  total: number;
}

export interface ReporteGerencialData {
  fechaInicio: string;
  fechaFin: string;
  balance: {
    ingresos_taller: number;
    mano_obra_taller: number;
    repuestos_taller: number;
    ordenes_entregadas_count: number;
    ingresos_pos: number;
    ventas_pos_count: number;
    ingresos_totales: number;
    gastos_totales: number;
    gastos_count: number;
    utilidad_neta: number;
    margen_pct: number;
    por_cobrar_taller: number;
    ordenes_activas_count: number;
  };
  movimientos: MovimientoCajaRow[];
  gastosPorCategoria: GastoCategoriaRow[];
  ordenesPeriodo: OrdenPeriodoRow[];
  inventario: {
    total_productos: number;
    total_unidades: number;
    capital_costo: number;
    valor_venta: number;
    ganancia_proyectada: number;
    criticos_count: number;
    stockCritico: StockCriticoRow[];
    topProductos: TopProductoRow[];
  };
  topClientes: TopClienteRow[];
  chartEstados: {
    labels: string[];
    data: number[];
    colors: string[];
  };
  chartHistorial: {
    labels: string[];
    ingreso: number[];
    gasto: number[];
  };
}

export async function getReporteGerencialData(
  fechaInicio: string,
  fechaFin: string
): Promise<ReporteGerencialData> {
  const startDate = new Date(`${fechaInicio}T00:00:00`);
  const endDate = new Date(`${fechaFin}T23:59:59`);
  const now = new Date();

  const mesesRanges = Array.from({ length: 6 }, (_, idx) => {
    const i = 5 - idx;
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return {
      label: d.toLocaleDateString("es-PE", { month: "short", year: "numeric" }),
      mStart: new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0),
      mEnd: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59),
    };
  });

  const [
    ventasPeriodo,
    ordenesPeriodoRaw,
    gastosPeriodo,
    ordenesActivasAgg,
    ordenesPorEstado,
    productosActivos,
    mesesData,
  ] = await withDbRetry(() =>
    Promise.all([
      prisma.venta.findMany({
        where: {
          estado: { not: "anulada" },
          fecha: { gte: startDate, lte: endDate },
        },
        include: {
          cliente: { select: { id: true, nombre: true, telefono: true } },
          detalles: {
            include: {
              producto: { select: { id: true, codigo: true, nombre: true } },
            },
          },
        },
        orderBy: { fecha: "desc" },
      }),
      prisma.ordenServicio.findMany({
        where: { fecha_recepcion: { gte: startDate, lte: endDate } },
        include: {
          cliente: { select: { id: true, nombre: true, telefono: true } },
          vehiculo: { select: { placa: true, marca: true, modelo: true } },
          repuestos: {
            include: {
              producto: { select: { id: true, codigo: true, nombre: true } },
            },
          },
        },
        orderBy: { fecha_recepcion: "desc" },
      }),
      prisma.gasto.findMany({
        where: { fecha: { gte: startDate, lte: endDate } },
        orderBy: { fecha: "desc" },
      }),
      prisma.ordenServicio.aggregate({
        where: { estado: { in: ["pendiente", "diagnostico", "reparado"] } },
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.ordenServicio.groupBy({
        by: ["estado"],
        _count: { id: true },
      }),
      prisma.producto.findMany({
        where: { estado: 1 },
        orderBy: [{ stock: "asc" }, { nombre: "asc" }],
      }),
      Promise.all(
        mesesRanges.map(async (r) => {
          const [vMes, oMes, gMes] = await Promise.all([
            prisma.venta.aggregate({
              where: {
                estado: { not: "anulada" },
                fecha: { gte: r.mStart, lte: r.mEnd },
              },
              _sum: { total: true },
            }),
            prisma.ordenServicio.aggregate({
              where: {
                estado: "entregado",
                fecha_recepcion: { gte: r.mStart, lte: r.mEnd },
              },
              _sum: { total: true },
            }),
            prisma.gasto.aggregate({
              where: { fecha: { gte: r.mStart, lte: r.mEnd } },
              _sum: { monto: true },
            }),
          ]);
          return {
            label: r.label,
            ingreso:
              Number(vMes._sum.total ?? 0) + Number(oMes._sum.total ?? 0),
            gasto: Number(gMes._sum.monto ?? 0),
          };
        })
      ),
    ])
  );

  // 1. Balance Financiero
  const ordenesEntregadas = ordenesPeriodoRaw.filter(
    (o) => o.estado === "entregado"
  );
  const ingresosTaller = ordenesEntregadas.reduce(
    (acc, o) => acc + Number(o.total ?? 0),
    0
  );
  const manoObraTaller = ordenesEntregadas.reduce(
    (acc, o) => acc + Number(o.costo_mano_obra ?? 0),
    0
  );
  const repuestosTaller = Math.max(0, ingresosTaller - manoObraTaller);

  const ingresosPos = ventasPeriodo.reduce(
    (acc, v) => acc + Number(v.total ?? 0),
    0
  );
  const ingresosTotales = ingresosTaller + ingresosPos;

  const gastosTotales = gastosPeriodo.reduce(
    (acc, g) => acc + Number(g.monto ?? 0),
    0
  );
  const utilidadNeta = ingresosTotales - gastosTotales;
  const margenPct =
    ingresosTotales > 0 ? (utilidadNeta / ingresosTotales) * 100 : 0;

  // 2. Movimientos de Caja
  const movimientos: MovimientoCajaRow[] = [
    ...ordenesEntregadas.map((o) => ({
      id: `ORD-${o.id}`,
      fecha: (o.fecha_recepcion ?? now).toISOString(),
      tipo: "Ingreso Taller" as const,
      referencia: `ORD-${String(o.id).padStart(4, "0")}`,
      detalle: `${o.cliente.nombre} · ${
        o.vehiculo?.placa || o.equipo_serie || "Vehículo"
      }`,
      monto: Number(o.total ?? 0),
    })),
    ...ventasPeriodo.map((v) => ({
      id: `VTA-${v.id}`,
      fecha: (v.fecha ?? now).toISOString(),
      tipo: "Ingreso POS" as const,
      referencia: `VENTA-${String(v.id).padStart(6, "0")}`,
      detalle: v.cliente?.nombre || "Público General",
      monto: Number(v.total ?? 0),
    })),
    ...gastosPeriodo.map((g) => ({
      id: `GST-${g.id}`,
      fecha: (g.fecha ?? now).toISOString(),
      tipo: "Egreso" as const,
      referencia: g.categoria || "General",
      detalle: g.descripcion,
      monto: Number(g.monto ?? 0),
    })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));

  // 3. Gastos por Categoría
  const gastoCatMap = new Map<string, { cantidad: number; monto: number }>();
  for (const g of gastosPeriodo) {
    const cat = g.categoria || "General";
    const prev = gastoCatMap.get(cat) ?? { cantidad: 0, monto: 0 };
    gastoCatMap.set(cat, {
      cantidad: prev.cantidad + 1,
      monto: prev.monto + Number(g.monto ?? 0),
    });
  }
  const gastosPorCategoria: GastoCategoriaRow[] = Array.from(
    gastoCatMap.entries()
  )
    .map(([categoria, info]) => ({
      categoria,
      cantidad: info.cantidad,
      monto: info.monto,
      porcentaje: gastosTotales > 0 ? (info.monto / gastosTotales) * 100 : 0,
    }))
    .sort((a, b) => b.monto - a.monto);

  // 4. Órdenes del periodo
  const ordenesPeriodo: OrdenPeriodoRow[] = ordenesPeriodoRaw.map((o) => {
    const total = Number(o.total ?? 0);
    const manoObra = Number(o.costo_mano_obra ?? 0);
    return {
      id: o.id,
      ticket: `ORD-${String(o.id).padStart(4, "0")}`,
      fecha: (o.fecha_recepcion ?? now).toISOString(),
      cliente: o.cliente.nombre,
      vehiculo: `${o.vehiculo?.placa || o.equipo_serie || "S/P"} · ${
        o.vehiculo?.marca || o.equipo_marca || ""
      } ${o.vehiculo?.modelo || o.equipo_modelo || ""}`.trim(),
      estado: o.estado,
      mano_obra: manoObra,
      repuestos: Math.max(0, total - manoObra),
      total,
    };
  });

  // 5. Inventario y Valorización
  let totalUnidades = 0;
  let capitalCosto = 0;
  let valorVenta = 0;
  const stockCritico: StockCriticoRow[] = [];

  for (const p of productosActivos) {
    const stk = p.stock ?? 0;
    const pCompra = Number(p.precio_compra ?? 0);
    const pVenta = Number(p.precio_venta ?? 0);
    totalUnidades += stk;
    capitalCosto += stk * pCompra;
    valorVenta += stk * pVenta;
    if (stk <= 5) {
      stockCritico.push({
        id: p.id,
        codigo: p.codigo || `ID-${p.id}`,
        nombre: p.nombre,
        categoria: p.categoria || "repuesto",
        stock: stk,
        precio_compra: pCompra,
        precio_venta: pVenta,
      });
    }
  }

  // Ranking de productos (POS + Repuestos usados en órdenes entregadas del periodo)
  const topProdMap = new Map<number, TopProductoRow>();
  for (const v of ventasPeriodo) {
    for (const d of v.detalles) {
      const prev = topProdMap.get(d.producto_id) ?? {
        id: d.producto_id,
        codigo: d.producto.codigo || `ID-${d.producto_id}`,
        nombre: d.producto.nombre,
        unidades: 0,
        ingresos: 0,
      };
      prev.unidades += d.cantidad;
      prev.ingresos += Number(d.subtotal ?? 0);
      topProdMap.set(d.producto_id, prev);
    }
  }
  for (const o of ordenesEntregadas) {
    for (const r of o.repuestos) {
      const prev = topProdMap.get(r.producto_id) ?? {
        id: r.producto_id,
        codigo: r.producto.codigo || `ID-${r.producto_id}`,
        nombre: r.producto.nombre,
        unidades: 0,
        ingresos: 0,
      };
      prev.unidades += r.cantidad;
      prev.ingresos += Number(r.subtotal ?? 0);
      topProdMap.set(r.producto_id, prev);
    }
  }
  const topProductos = Array.from(topProdMap.values())
    .sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos)
    .slice(0, 10);

  // 6. Top Clientes del periodo
  const clienteMap = new Map<number, TopClienteRow>();
  for (const o of ordenesEntregadas) {
    const prev = clienteMap.get(o.cliente.id) ?? {
      id: o.cliente.id,
      nombre: o.cliente.nombre,
      telefono: o.cliente.telefono || "—",
      ordenes_count: 0,
      ventas_count: 0,
      total: 0,
    };
    prev.ordenes_count += 1;
    prev.total += Number(o.total ?? 0);
    clienteMap.set(o.cliente.id, prev);
  }
  for (const v of ventasPeriodo) {
    if (!v.cliente) continue;
    const prev = clienteMap.get(v.cliente.id) ?? {
      id: v.cliente.id,
      nombre: v.cliente.nombre,
      telefono: v.cliente.telefono || "—",
      ordenes_count: 0,
      ventas_count: 0,
      total: 0,
    };
    prev.ventas_count += 1;
    prev.total += Number(v.total ?? 0);
    clienteMap.set(v.cliente.id, prev);
  }
  const topClientes = Array.from(clienteMap.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  // 7. Gráficos
  const labelsEstado: string[] = [];
  const dataEstado: number[] = [];
  const coloresEstado: string[] = [];
  const labelMap: Record<string, string> = {
    pendiente: "Pendiente",
    diagnostico: "En Diagnóstico",
    reparado: "Reparado",
    entregado: "Entregado",
    cancelado: "Anulada",
  };
  const colorMap: Record<string, string> = {
    pendiente: "#f59e0b",
    diagnostico: "#06b6d4",
    reparado: "#3b82f6",
    entregado: "#10b981",
    cancelado: "#ef4444",
  };
  for (const e of ordenesPorEstado) {
    labelsEstado.push(labelMap[e.estado] ?? e.estado);
    dataEstado.push(e._count.id);
    coloresEstado.push(colorMap[e.estado] ?? "#64748b");
  }

  return {
    fechaInicio,
    fechaFin,
    balance: {
      ingresos_taller: ingresosTaller,
      mano_obra_taller: manoObraTaller,
      repuestos_taller: repuestosTaller,
      ordenes_entregadas_count: ordenesEntregadas.length,
      ingresos_pos: ingresosPos,
      ventas_pos_count: ventasPeriodo.length,
      ingresos_totales: ingresosTotales,
      gastos_totales: gastosTotales,
      gastos_count: gastosPeriodo.length,
      utilidad_neta: utilidadNeta,
      margen_pct: margenPct,
      por_cobrar_taller: Number(ordenesActivasAgg._sum.total ?? 0),
      ordenes_activas_count: ordenesActivasAgg._count.id ?? 0,
    },
    movimientos,
    gastosPorCategoria,
    ordenesPeriodo,
    inventario: {
      total_productos: productosActivos.length,
      total_unidades: totalUnidades,
      capital_costo: capitalCosto,
      valor_venta: valorVenta,
      ganancia_proyectada: valorVenta - capitalCosto,
      criticos_count: stockCritico.length,
      stockCritico,
      topProductos,
    },
    topClientes,
    chartEstados: {
      labels: labelsEstado,
      data: dataEstado,
      colors: coloresEstado,
    },
    chartHistorial: {
      labels: mesesData.map((m) => m.label),
      ingreso: mesesData.map((m) => m.ingreso),
      gasto: mesesData.map((m) => m.gasto),
    },
  };
}
