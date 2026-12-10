import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function daysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

async function main() {
  console.log("Iniciando carga de datos de prueba en Neon...");

  // 0. Configuración inicial (USD, $, 15%)
  await prisma.configuracion.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      nombre_sistema: "Taller Pro",
      moneda: "USD",
      simbolo_moneda: "$",
      impuesto: 15.0,
      telefono: "",
      email: "",
      direccion: "",
      mensaje_ticket: "¡Gracias por su preferencia!",
    },
  });

  // 1. Verificar que exista un administrador creado vía /setup (nunca crear uno por defecto)
  const admin = await prisma.usuario.findFirst({
    where: { rol: "admin", estado: 1 },
    orderBy: { id: "asc" },
  });

  if (!admin) {
    console.log(
      "No existe ningún administrador configurado. Completa la instalación inicial en /setup antes de cargar datos de prueba."
    );
    return;
  }

  const tecnico =
    (await prisma.usuario.findFirst({ where: { rol: "tecnico", estado: 1 } })) ?? admin;
  const vendedor =
    (await prisma.usuario.findFirst({ where: { rol: "vendedor", estado: 1 } })) ?? admin;

  const existingClientes = await prisma.cliente.count();
  if (existingClientes > 0) {
    console.log("Ya existen datos en la base. Saltando duplicación.");
    return;
  }

  // 2. Clientes (5)
  const clientesData = [
    {
      nombre: "Juan Pérez Martínez",
      telefono: "0991234567",
      email: "juan.perez@correo.com",
      direccion: "Av. Amazonas N34-120",
      estado: 1,
    },
    {
      nombre: "María Fernanda López",
      telefono: "0987654321",
      email: "maria.lopez@correo.com",
      direccion: "Calle Los Shyris 450",
      estado: 1,
    },
    {
      nombre: "Roberto Andrade Silva",
      telefono: "0994455667",
      email: "roberto.andrade@correo.com",
      direccion: "Av. 6 de Diciembre 890",
      estado: 1,
    },
    {
      nombre: "Lucía Torres Vega",
      telefono: "0971122334",
      email: "lucia.torres@correo.com",
      direccion: "Av. Eloy Alfaro 210",
      estado: 1,
    },
    {
      nombre: "Diego Morales Castro",
      telefono: "0965544332",
      email: "diego.morales@correo.com",
      direccion: "Sector La Carolina, Calle 8",
      estado: 1,
    },
  ];

  const clientes = [];
  for (const c of clientesData) {
    clientes.push(await prisma.cliente.create({ data: c }));
  }

  // 3. Vehículos (6 vehículos; Juan Pérez tiene 2 carros distintos)
  const vehiculosData = [
    {
      cliente_id: clientes[0].id,
      placa: "PBA-4521",
      tipo: "SUV / Crossover",
      marca: "Hyundai",
      modelo: "Tucson",
      anio: 2021,
      color: "Gris Plata",
    },
    {
      cliente_id: clientes[0].id,
      placa: "PCJ-7788",
      tipo: "Hatchback",
      marca: "Chevrolet",
      modelo: "Spark GT",
      anio: 2019,
      color: "Rojo",
    },
    {
      cliente_id: clientes[1].id,
      placa: "GSA-9082",
      tipo: "Automóvil / Sedán",
      marca: "Toyota",
      modelo: "Corolla",
      anio: 2020,
      color: "Blanco",
    },
    {
      cliente_id: clientes[2].id,
      placa: "PQR-1120",
      tipo: "Camioneta / Pick-up",
      marca: "Nissan",
      modelo: "Frontier",
      anio: 2022,
      color: "Negro",
    },
    {
      cliente_id: clientes[3].id,
      placa: "ABC-123",
      tipo: "Hatchback",
      marca: "Kia",
      modelo: "Rio",
      anio: 2020,
      color: "Azul",
    },
    {
      cliente_id: clientes[4].id,
      placa: "XYZ-789",
      tipo: "Automóvil / Sedán",
      marca: "Chevrolet",
      modelo: "Cruze",
      anio: 2018,
      color: "Plata",
    },
  ];

  const vehiculos = [];
  for (const v of vehiculosData) {
    vehiculos.push(await prisma.vehiculo.create({ data: v }));
  }

  // 4. Productos (8) + Kardex
  const productosData = [
    {
      codigo: "FIL-001",
      nombre: "Filtro de Aceite Sintético Bosch",
      categoria: "filtros",
      precio_compra: 6.5,
      precio_venta: 14.0,
      stock: 25,
    },
    {
      codigo: "ACE-002",
      nombre: "Aceite Mobil 1 5W-30 Full Synthetic (Galón)",
      categoria: "fluidos",
      precio_compra: 28.0,
      precio_venta: 48.0,
      stock: 18,
    },
    {
      codigo: "FRE-003",
      nombre: "Juego Pastillas de Freno Delanteras Cerámicas",
      categoria: "frenos",
      precio_compra: 24.0,
      precio_venta: 52.0,
      stock: 4,
    },
    {
      codigo: "BAT-004",
      nombre: "Batería Bosch S4 12V 65Ah",
      categoria: "electrico",
      precio_compra: 75.0,
      precio_venta: 125.0,
      stock: 3,
    },
    {
      codigo: "BUJ-005",
      nombre: "Kit 4 Bujías Iridium NGK",
      categoria: "repuesto",
      precio_compra: 22.0,
      precio_venta: 44.0,
      stock: 15,
    },
    {
      codigo: "REF-006",
      nombre: "Refrigerante Prestone 50/50 (Galón)",
      categoria: "fluidos",
      precio_compra: 9.0,
      precio_venta: 18.5,
      stock: 20,
    },
    {
      codigo: "ACC-007",
      nombre: "Plumillas Limpiaparabrisas Silicona (Par)",
      categoria: "accesorio",
      precio_compra: 7.0,
      precio_venta: 16.0,
      stock: 14,
    },
    {
      codigo: "SER-008",
      nombre: "Escaneo Computarizado OBD-II",
      categoria: "servicio",
      precio_compra: 0.0,
      precio_venta: 25.0,
      stock: 99,
    },
  ];

  const productos = [];
  for (const p of productosData) {
    const created = await prisma.producto.create({
      data: { ...p, estado: 1 },
    });
    productos.push(created);

    await prisma.kardex.create({
      data: {
        producto_id: created.id,
        usuario_id: admin.id,
        tipo: "entrada",
        cantidad: p.stock,
        stock_anterior: 0,
        stock_actual: p.stock,
        motivo: "Inventario inicial de prueba",
        fecha: daysAgo(45),
      },
    });
  }

  // 5. Órdenes de Servicio enlazadas a vehiculo_id
  const ord1 = await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[0].id,
      vehiculo_id: vehiculos[0].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[0].tipo,
      equipo_marca: vehiculos[0].marca,
      equipo_modelo: vehiculos[0].modelo,
      equipo_serie: vehiculos[0].placa,
      kilometraje: 64200,
      nivel_combustible: "1/2",
      falla_reportada: "Ruido metálico al frenar en bajada y vibración en el volante.",
      estado: "pendiente",
      fecha_recepcion: daysAgo(1),
      costo_mano_obra: 0,
      total: 0,
    },
  });
  await prisma.historialOrden.create({
    data: {
      orden_id: ord1.id,
      usuario_id: admin.id,
      accion: "Creación",
      detalle: "Vehículo ingresado al taller (Placa: PBA-4521)",
      fecha: daysAgo(1),
    },
  });

  const ord2 = await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[1].id,
      vehiculo_id: vehiculos[2].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[2].tipo,
      equipo_marca: vehiculos[2].marca,
      equipo_modelo: vehiculos[2].modelo,
      equipo_serie: vehiculos[2].placa,
      kilometraje: 60150,
      nivel_combustible: "3/4",
      falla_reportada: "Mantenimiento preventivo de los 60,000 km.",
      estado: "pendiente",
      fecha_recepcion: daysAgo(0),
      costo_mano_obra: 0,
      total: 0,
    },
  });
  await prisma.historialOrden.create({
    data: {
      orden_id: ord2.id,
      usuario_id: admin.id,
      accion: "Creación",
      detalle: "Vehículo ingresado al taller (Placa: GSA-9082)",
      fecha: daysAgo(0),
    },
  });

  const ord3 = await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[2].id,
      vehiculo_id: vehiculos[3].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[3].tipo,
      equipo_marca: vehiculos[3].marca,
      equipo_modelo: vehiculos[3].modelo,
      equipo_serie: vehiculos[3].placa,
      kilometraje: 48900,
      nivel_combustible: "1/4",
      falla_reportada: "Testigo Check Engine encendido y pérdida de potencia.",
      observaciones_tecnicas:
        "Escaneo OBD-II arroja falla de encendido en cilindro 2. Revisando bujías y bobinas.",
      estado: "diagnostico",
      fecha_recepcion: daysAgo(2),
      costo_mano_obra: 25,
      total: 25,
    },
  });
  await prisma.historialOrden.createMany({
    data: [
      {
        orden_id: ord3.id,
        usuario_id: admin.id,
        accion: "Creación",
        detalle: "Vehículo ingresado al taller (Placa: PQR-1120)",
        fecha: daysAgo(2),
      },
      {
        orden_id: ord3.id,
        usuario_id: tecnico.id,
        accion: "Cambio de Estado",
        detalle: "Estado cambiado a DIAGNOSTICO",
        fecha: daysAgo(2),
      },
    ],
  });

  const ord4 = await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[3].id,
      vehiculo_id: vehiculos[4].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[4].tipo,
      equipo_marca: vehiculos[4].marca,
      equipo_modelo: vehiculos[4].modelo,
      equipo_serie: vehiculos[4].placa,
      kilometraje: 52300,
      nivel_combustible: "1/2",
      falla_reportada: "Cambio de aceite, filtros y revisión de frenos delanteros.",
      observaciones_tecnicas:
        "Se realizó cambio de aceite 5W-30, filtro Bosch y pastillas cerámicas delanteras. Prueba de ruta OK.",
      estado: "reparado",
      fecha_recepcion: daysAgo(3),
      costo_mano_obra: 45,
      total: 159,
    },
  });
  await prisma.ordenRepuesto.createMany({
    data: [
      {
        orden_id: ord4.id,
        producto_id: productos[0].id,
        cantidad: 1,
        precio_unitario: 14,
        subtotal: 14,
      },
      {
        orden_id: ord4.id,
        producto_id: productos[1].id,
        cantidad: 1,
        precio_unitario: 48,
        subtotal: 48,
      },
      {
        orden_id: ord4.id,
        producto_id: productos[2].id,
        cantidad: 1,
        precio_unitario: 52,
        subtotal: 52,
      },
    ],
  });
  await prisma.historialOrden.createMany({
    data: [
      {
        orden_id: ord4.id,
        usuario_id: admin.id,
        accion: "Creación",
        detalle: "Vehículo ingresado al taller (Placa: ABC-123)",
        fecha: daysAgo(3),
      },
      {
        orden_id: ord4.id,
        usuario_id: tecnico.id,
        accion: "Cambio de Estado",
        detalle: "Estado cambiado a REPARADO",
        fecha: daysAgo(1),
      },
    ],
  });

  const ord5 = await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[4].id,
      vehiculo_id: vehiculos[5].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[5].tipo,
      equipo_marca: vehiculos[5].marca,
      equipo_modelo: vehiculos[5].modelo,
      equipo_serie: vehiculos[5].placa,
      kilometraje: 78500,
      nivel_combustible: "1/2",
      falla_reportada: "No enciende por las mañanas, batería descargada.",
      observaciones_tecnicas:
        "Batería reemplazada por Bosch S4 65Ah y limpieza de bornes. Alternador cargando a 14.2V.",
      estado: "entregado",
      fecha_recepcion: daysAgo(4),
      costo_mano_obra: 20,
      total: 145,
    },
  });
  await prisma.ordenRepuesto.create({
    data: {
      orden_id: ord5.id,
      producto_id: productos[3].id,
      cantidad: 1,
      precio_unitario: 125,
      subtotal: 125,
    },
  });
  await prisma.historialOrden.create({
    data: {
      orden_id: ord5.id,
      usuario_id: admin.id,
      accion: "Cambio de Estado",
      detalle: "Estado cambiado a ENTREGADO",
      fecha: daysAgo(3),
    },
  });

  // Segundo carro de Juan Pérez (PCJ-7788) con una orden entregada
  await prisma.ordenServicio.create({
    data: {
      cliente_id: clientes[0].id,
      vehiculo_id: vehiculos[1].id,
      usuario_id: tecnico.id,
      equipo_tipo: vehiculos[1].tipo,
      equipo_marca: vehiculos[1].marca,
      equipo_modelo: vehiculos[1].modelo,
      equipo_serie: vehiculos[1].placa,
      kilometraje: 41200,
      nivel_combustible: "Lleno",
      falla_reportada: "Afinamiento de motor y cambio de bujías.",
      observaciones_tecnicas: "Cambio de 4 bujías Iridium NGK y limpieza de inyectores.",
      estado: "entregado",
      fecha_recepcion: daysAgo(35),
      costo_mano_obra: 60,
      total: 104,
    },
  });

  // 6. Ventas POS
  const ventasSeed = [
    {
      cliente_id: clientes[0].id,
      usuario_id: vendedor.id,
      fecha: daysAgo(2),
      items: [
        { prod: productos[1], cant: 2 },
        { prod: productos[0], cant: 2 },
      ],
    },
    {
      cliente_id: null,
      usuario_id: vendedor.id,
      fecha: daysAgo(5),
      items: [
        { prod: productos[5], cant: 2 },
        { prod: productos[6], cant: 1 },
      ],
    },
    {
      cliente_id: clientes[2].id,
      usuario_id: admin.id,
      fecha: daysAgo(32),
      items: [
        { prod: productos[4], cant: 2 },
        { prod: productos[7], cant: 1 },
      ],
    },
    {
      cliente_id: clientes[1].id,
      usuario_id: vendedor.id,
      fecha: daysAgo(62),
      items: [{ prod: productos[1], cant: 3 }],
    },
  ];

  for (const vs of ventasSeed) {
    const total = vs.items.reduce(
      (acc, it) => acc + Number(it.prod.precio_venta ?? 0) * it.cant,
      0
    );
    const v = await prisma.venta.create({
      data: {
        cliente_id: vs.cliente_id,
        usuario_id: vs.usuario_id,
        fecha: vs.fecha,
        total,
      },
    });
    for (const it of vs.items) {
      const pu = Number(it.prod.precio_venta ?? 0);
      await prisma.detalleVenta.create({
        data: {
          venta_id: v.id,
          producto_id: it.prod.id,
          cantidad: it.cant,
          precio_unitario: pu,
          subtotal: pu * it.cant,
        },
      });
    }
  }

  // 7. Gastos
  await prisma.gasto.createMany({
    data: [
      {
        descripcion: "Pago de energía eléctrica y agua del taller",
        categoria: "Servicios",
        monto: 85.5,
        fecha: daysAgo(4),
        usuario_id: admin.id,
      },
      {
        descripcion: "Alquiler mensual del local",
        categoria: "Alquiler",
        monto: 450.0,
        fecha: daysAgo(10),
        usuario_id: admin.id,
      },
      {
        descripcion: "Compra de desengrasante y trapos industriales",
        categoria: "Insumos",
        monto: 42.0,
        fecha: daysAgo(3),
        usuario_id: admin.id,
      },
      {
        descripcion: "Adelanto quincenal personal técnico",
        categoria: "Sueldos",
        monto: 280.0,
        fecha: daysAgo(33),
        usuario_id: admin.id,
      },
    ],
  });

  console.log("Datos de prueba cargados correctamente.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
