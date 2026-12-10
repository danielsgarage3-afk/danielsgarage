"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchSelect, { type SelectOption } from "@/components/ui/SearchSelect";
import { mostrarCargando, cerrarCargando, alertaError } from "@/lib/alerts";
import { matchesSmartSearch, normalizeText } from "@/lib/textSearch";

export interface PosProducto {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  precio_venta: number;
  stock: number;
  imagen: string | null;
}

interface CartItem {
  producto_id: number;
  codigo: string;
  nombre: string;
  precio: number;
  stock: number;
  cantidad: number;
}

interface PosClientProps {
  productos: PosProducto[];
  clientes: SelectOption[];
  simboloMoneda: string;
}

const CATEGORIAS = [
  { value: "", label: "Todas" },
  { value: "repuesto", label: "Repuestos" },
  { value: "frenos", label: "Frenos" },
  { value: "fluidos", label: "Fluidos" },
  { value: "filtros", label: "Filtros" },
  { value: "electrico", label: "Eléctrico" },
  { value: "accesorio", label: "Accesorios" },
  { value: "servicio", label: "Servicios" },
];

export default function PosClient({
  productos,
  clientes,
  simboloMoneda,
}: PosClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [catalogPage, setCatalogPage] = useState(1);
  const [clienteId, setClienteId] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pagaCon, setPagaCon] = useState("");
  const [loading, setLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const CATALOG_PAGE_SIZE = 9;

  const productosFiltrados = useMemo(() => {
    const q = search.trim();
    return productos.filter((p) => {
      if (categoriaFiltro && p.categoria !== categoriaFiltro) return false;
      if (!q) return true;
      return matchesSmartSearch(`${p.codigo} ${p.nombre}`, q);
    });
  }, [productos, search, categoriaFiltro]);

  const totalCatalogPages = Math.max(
    1,
    Math.ceil(productosFiltrados.length / CATALOG_PAGE_SIZE)
  );
  const currentCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const catalogStartIdx = (currentCatalogPage - 1) * CATALOG_PAGE_SIZE;
  const productosPaginados = productosFiltrados.slice(
    catalogStartIdx,
    catalogStartIdx + CATALOG_PAGE_SIZE
  );

  const cartMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.producto_id, item.cantidad);
    }
    return map;
  }, [cart]);

  const addProduct = (prod: PosProducto) => {
    const enCarrito = cartMap.get(prod.id) ?? 0;
    if (enCarrito >= prod.stock) {
      alertaError(`Stock máximo alcanzado para ${prod.nombre}.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.producto_id === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.producto_id === prod.id
            ? { ...i, cantidad: i.cantidad + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          producto_id: prod.id,
          codigo: prod.codigo,
          nombre: prod.nombre,
          precio: prod.precio_venta,
          stock: prod.stock,
          cantidad: 1,
        },
      ];
    });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = normalizeText(search);
    if (!q) return;

    const exact = productos.find((p) => normalizeText(p.codigo) === q);
    if (exact) {
      addProduct(exact);
      setSearch("");
      setCatalogPage(1);
      searchInputRef.current?.focus();
      return;
    }
    if (productosFiltrados.length === 1) {
      addProduct(productosFiltrados[0]);
      setSearch("");
      setCatalogPage(1);
      searchInputRef.current?.focus();
      return;
    }
    if (productosFiltrados.length === 0) {
      alertaError(`No se encontró ningún producto con "${search.trim()}".`);
      searchInputRef.current?.select();
    }
  };

  const updateCantidad = (productoId: number, val: number) => {
    setCart((prev) =>
      prev.map((i) => {
        if (i.producto_id !== productoId) return i;
        const clamped = Math.min(Math.max(1, val), i.stock);
        return { ...i, cantidad: clamped };
      })
    );
  };

  const removeItem = (productoId: number) => {
    setCart((prev) => prev.filter((i) => i.producto_id !== productoId));
  };

  const totalUnidades = useMemo(
    () => cart.reduce((acc, item) => acc + item.cantidad, 0),
    [cart]
  );

  const total = useMemo(
    () => cart.reduce((acc, item) => acc + item.precio * item.cantidad, 0),
    [cart]
  );

  const montoRecibido = Number(pagaCon || 0);
  const vuelto = pagaCon !== "" ? montoRecibido - total : null;

  const confirmarVenta = async () => {
    if (cart.length === 0) {
      alertaError("Agrega al menos un producto al carrito.");
      return;
    }
    setLoading(true);
    mostrarCargando("Registrando venta...", "Generando ticket y descontando stock.");

    try {
      const res = await fetch("/api/ventas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_id: clienteId ? Number(clienteId) : null,
          items: cart.map((i) => ({
            producto_id: i.producto_id,
            cantidad: i.cantidad,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        cerrarCargando();
        alertaError(data.error || "Error al registrar la venta.");
        setLoading(false);
        return;
      }
      cerrarCargando();
      router.push(`/ventas?saved=${data.id}`);
      router.refresh();
    } catch {
      cerrarCargando();
      alertaError("Error de conexión al registrar la venta.");
      setLoading(false);
    }
  };

  return (
    <div className="px-1 py-1.5">
      {/* Encabezado */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1
            className="mb-0.5 text-[1.45rem] font-extrabold tracking-[-0.5px] text-slate-900 md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Punto de Venta (POS)
          </h1>
          <p className="mb-0 text-[0.88rem] font-medium text-slate-500">
            Selección rápida de repuestos, cálculo en caja y emisión de comprobantes
          </p>
        </div>

        <Link
          href="/ventas"
          className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2 text-[0.86rem] font-semibold text-slate-600 no-underline shadow-2xs transition hover:bg-slate-50 hover:text-slate-900"
        >
          <i className="fa-solid fa-arrow-left" />
          <span>Historial de Ventas</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Izquierda: Buscador y Catálogo Visual (7/12) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <i className="fa-solid fa-magnifying-glass" />
                </span>
                <input
                  ref={searchInputRef}
                  type="search"
                  autoFocus
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCatalogPage(1);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Buscar producto por nombre o código..."
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-800 outline-none focus:border-[#ff5500] focus:bg-white focus:ring-[3px] focus:ring-[#ff5500]/10"
                />
              </div>
              <select
                value={categoriaFiltro}
                onChange={(e) => {
                  setCategoriaFiltro(e.target.value);
                  setCatalogPage(1);
                }}
                className="rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-[#ff5500] focus:bg-white"
              >
                {CATEGORIAS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cuadrícula de productos */}
          <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)]">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Catálogo disponible ({productosFiltrados.length})
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                Haz clic en un producto para agregarlo
              </span>
            </div>

            {productosFiltrados.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-400">
                <i className="fa-solid fa-box-open mb-2 block text-2xl text-slate-300" />
                No hay productos que coincidan con tu búsqueda.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {productosPaginados.map((p) => {
                  const enCarrito = cartMap.get(p.id) ?? 0;
                  const stockRestante = p.stock - enCarrito;
                  const agotado = stockRestante <= 0;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={agotado}
                      onClick={() => addProduct(p)}
                      className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-3 text-left transition-all ${
                        agotado
                          ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-55"
                          : enCarrito > 0
                          ? "border-[#ff5500]/50 bg-orange-50/40 shadow-xs hover:border-[#ff5500]"
                          : "border-slate-200/80 bg-white hover:-translate-y-0.5 hover:border-[#ff5500]/60 hover:shadow-md"
                      }`}
                    >
                      <div>
                        <div className="mb-2.5 flex items-start justify-between gap-2">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                            {p.imagen ? (
                              <img
                                src={
                                  p.imagen.startsWith("data:") ||
                                  p.imagen.startsWith("http") ||
                                  p.imagen.startsWith("/")
                                    ? p.imagen
                                    : `/uploads/productos/${p.imagen}`
                                }
                                alt={p.nombre}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <i className="fa-solid fa-gear text-lg text-slate-300" />
                            )}
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              stockRestante <= 0
                                ? "bg-red-100 text-red-700"
                                : stockRestante <= 5
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            Stock: {stockRestante}
                          </span>
                        </div>

                        {p.codigo && (
                          <div className="mb-0.5 font-mono text-[10px] font-bold text-slate-400">
                            {p.codigo}
                          </div>
                        )}
                        <div className="line-clamp-2 text-xs font-bold text-slate-800 group-hover:text-[#ff5500]">
                          {p.nombre}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                        <span className="font-mono text-sm font-extrabold text-slate-900">
                          {simboloMoneda}
                          {p.precio_venta.toFixed(2)}
                        </span>
                        {enCarrito > 0 ? (
                          <span className="rounded-lg bg-[#ff5500] px-2 py-0.5 text-[10px] font-bold text-white">
                            En ticket: {enCarrito}
                          </span>
                        ) : (
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-600 transition group-hover:bg-[#ff5500] group-hover:text-white">
                            <i className="fa-solid fa-plus" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    Mostrando {catalogStartIdx + 1} a{" "}
                    {Math.min(
                      catalogStartIdx + CATALOG_PAGE_SIZE,
                      productosFiltrados.length
                    )}{" "}
                    de {productosFiltrados.length} productos
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentCatalogPage <= 1}
                      onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <span className="px-2 font-medium text-slate-700">
                      {currentCatalogPage} / {totalCatalogPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentCatalogPage >= totalCatalogPages}
                      onClick={() =>
                        setCatalogPage((p) =>
                          Math.min(totalCatalogPages, p + 1)
                        )
                      }
                      className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Derecha: Ticket / Carrito Unificado (5/12) */}
        <div className="overflow-hidden rounded-[20px] border-[1.5px] border-slate-200/80 bg-white shadow-[0_12px_32px_-4px_rgba(15,23,42,0.08)] lg:col-span-5">
          {/* Cabecera oscura */}
          <div className="flex items-center justify-between bg-slate-900 px-5 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff5500] text-sm text-white">
                <i className="fa-solid fa-receipt" />
              </div>
              <div>
                <h2 className="m-0 text-sm font-bold">Ticket de Venta</h2>
                <p className="m-0 text-[11px] text-slate-400">
                  {cart.length} {cart.length === 1 ? "producto" : "productos"} ·{" "}
                  {totalUnidades} {totalUnidades === 1 ? "unidad" : "unidades"}
                </p>
              </div>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-300"
              >
                <i className="fa-solid fa-trash-can mr-1" /> Vaciar
              </button>
            )}
          </div>

          <div className="space-y-4 p-5">
            {/* Cliente */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <i className="fa-solid fa-user text-[#ff5500]" />
                <span>Cliente (Opcional)</span>
              </label>
              <SearchSelect
                options={[
                  { value: "", label: "Público General" },
                  ...[...clientes].sort((a, b) =>
                    a.label.localeCompare(b.label, "es", {
                      sensitivity: "base",
                    })
                  ),
                ]}
                value={clienteId}
                onChange={setClienteId}
                placeholder="Público General"
              />
            </div>

            {/* Lista de ítems */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50">
              {cart.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-lg text-slate-400">
                    <i className="fa-solid fa-cart-shopping" />
                  </div>
                  <p className="m-0 text-xs font-medium text-slate-500">
                    El ticket está vacío. Selecciona productos del catálogo.
                  </p>
                </div>
              ) : (
                <div className="max-h-[260px] divide-y divide-slate-200/70 overflow-y-auto">
                  {cart.map((item) => (
                    <div
                      key={item.producto_id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 sm:flex-nowrap"
                    >
                      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                        <div className="truncate text-xs font-bold text-slate-800">
                          {item.nombre}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {simboloMoneda}
                          {item.precio.toFixed(2)} c/u
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateCantidad(item.producto_id, item.cantidad - 1)
                          }
                          disabled={item.cantidad <= 1}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={item.stock}
                          value={item.cantidad}
                          onChange={(e) =>
                            updateCantidad(
                              item.producto_id,
                              Number(e.target.value || 1)
                            )
                          }
                          className="h-7 w-11 rounded-lg border border-slate-200 text-center text-xs font-bold text-slate-800 outline-none focus:border-[#ff5500]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCantidad(item.producto_id, item.cantidad + 1)
                          }
                          disabled={item.cantidad >= item.stock}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <div className="w-16 text-right font-mono text-xs font-extrabold text-slate-900">
                        {simboloMoneda}
                        {(item.precio * item.cantidad).toFixed(2)}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.producto_id)}
                        title="Quitar producto"
                        className="cursor-pointer rounded-lg p-1.5 text-xs text-red-500 hover:bg-red-50"
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Calculadora rápida de vuelto */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  Paga con ({simboloMoneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={pagaCon}
                  onChange={(e) => setPagaCon(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm font-semibold text-slate-800 outline-none focus:border-[#ff5500]"
                />
              </div>
              <div className="flex flex-col justify-center text-right">
                <span className="text-[10px] font-bold uppercase text-slate-500">
                  Vuelto / Cambio
                </span>
                <span
                  className={`font-mono text-base font-extrabold ${
                    vuelto !== null && vuelto < 0
                      ? "text-red-600"
                      : "text-emerald-600"
                  }`}
                >
                  {vuelto === null
                    ? `${simboloMoneda}0.00`
                    : `${simboloMoneda}${vuelto.toFixed(2)}`}
                </span>
              </div>
            </div>

            {/* Total destacado */}
            <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-4 text-white">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total a Pagar
                </div>
                <div className="text-[11px] text-slate-400">
                  Pago al contado
                </div>
              </div>
              <div
                className="font-mono text-3xl font-extrabold text-[#ff7700]"
                style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
              >
                {simboloMoneda} {total.toFixed(2)}
              </div>
            </div>

            {/* Botón confirmar */}
            <button
              type="button"
              disabled={loading || cart.length === 0}
              onClick={confirmarVenta}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] py-3.5 text-sm font-bold text-white shadow-[0_6px_20px_rgba(255,85,0,0.3)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin" />
                  <span>Procesando venta...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-check-double" />
                  <span>Confirmar y Registrar Venta</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
