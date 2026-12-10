# Sistema Taller — Next.js + React + Tailwind CSS + PostgreSQL

Migración completa del Sistema de Taller y Reparaciones (originalmente en PHP MVC) a **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Prisma ORM** y **PostgreSQL**.

## Requisitos
- **Node.js** 20+
- **PostgreSQL 12+** (o **Docker Desktop** usando el `docker-compose.yml` incluido)

## Puesta en marcha rápida

1. **Levantar PostgreSQL con Docker** (carga automáticamente `prisma/init.sql` con las 11 tablas y el usuario administrador inicial):
   ```powershell
   cd nextjs
   docker compose up -d
   ```
   *(Si usas un PostgreSQL propio, importa `prisma/init.sql` y ajusta `DATABASE_URL` en `.env`.)*

2. **Instalar dependencias y generar cliente Prisma**:
   ```powershell
   npm install
   npx prisma generate
   ```

3. **Iniciar en desarrollo**:
   ```powershell
   npm run dev
   ```
   Abre [http://localhost:3000/login](http://localhost:3000/login).

4. **Compilar para producción**:
   ```powershell
   npm run build
   npm start
   ```

## Módulos Migrados
- **Autenticación (`/login`):** Sesiones firmadas HMAC en cookie `HttpOnly`, compatibilidad con hashes `$2y$` de PHP y protección de rutas por rol (`admin`, `tecnico`, `vendedor`) en `src/middleware.ts`.
- **Dashboard (`/`):** KPIs del mes, menú de acción rápida y últimas 5 órdenes.
- **Órdenes de Servicio (`/ordenes`, `/ordenes/detalle`, `/ordenes/imprimir`, `/ordenes/etiqueta`, `/ordenes/garantia`):** Ciclo completo, diagnóstico, repuestos con transacciones atómicas en `kardex`, mano de obra, bitácora y documentos imprimibles.
- **Clientes (`/clientes`, `/clientes/perfil`):** Directorio y Perfil 360° con LTV y tabs paginados.
- **Inventario (`/productos`, `/productos/historial`):** CRUD con imágenes, alerta de stock crítico (`<= 5`) y Kardex.
- **Ventas POS (`/ventas`, `/ventas/crear`, `/ventas/imprimir`):** Punto de venta con descuento de stock y ticket térmico con código de barras.
- **Gastos (`/gastos`):** Registro y control de egresos (solo `admin`).
- **Reportes (`/reportes`):** Balance financiero, utilidad neta y 3 gráficos Chart.js (solo `admin`).
- **Personal (`/usuarios`) y Configuración (`/configuracion`):** Gestión de usuarios/roles, identidad, logo y descarga de respaldo `.sql` (solo `admin`).
- **Rastreo Público (`/rastreo`):** Consulta de estado por ticket o placa sin login.
