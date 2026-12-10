"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import {
  confirmarAccion,
  mostrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

export interface ProductoRow extends Record<string, unknown> {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  stock: number;
  precio_compra: number;
  precio_venta: number;
  imagen: string | null;
  estado: number;
}

interface ProductosClientProps {
  productos: ProductoRow[];
  simboloMoneda: string;
}

export default function ProductosClient({
  productos,
  simboloMoneda,
}: ProductosClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("repuesto");
  const [stock, setStock] = useState("0");
  const [precioCompra, setPrecioCompra] = useState("");
  const [precioVenta, setPrecioVenta] = useState("");
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [imagenFile, setImagenFile] = useState<File | null>(null);

  const [ajusteOpen, setAjusteOpen] = useState(false);
  const [ajusteProd, setAjusteProd] = useState<ProductoRow | null>(null);
  const [ajusteTipo, setAjusteTipo] = useState<"entrada" | "salida">("entrada");
  const [ajusteCantidad, setAjusteCantidad] = useState("1");
  const [ajusteMotivo, setAjusteMotivo] = useState("");

  const [loading, setLoading] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [camaraActiva, setCamaraActiva] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nombreInputRef = useRef<HTMLInputElement | null>(null);

  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroStock, setFiltroStock] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");

  const codigoDuplicado = useMemo(() => {
    const norm = codigo.trim().toUpperCase();
    if (!norm) return false;
    return productos.some(
      (p) => p.codigo.trim().toUpperCase() === norm && p.id !== editId
    );
  }, [codigo, productos, editId]);

  const detenerCamara = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamaraActiva(false);
  };

  useEffect(() => {
    if (camaraActiva && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [camaraActiva]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const productosFiltrados = useMemo(
    () =>
      productos.filter((p) => {
        if (filtroCategoria && p.categoria !== filtroCategoria) return false;
        if (filtroStock === "critico" && p.stock > 5) return false;
        if (filtroStock === "normal" && p.stock <= 5) return false;
        if (filtroStock === "agotado" && p.stock !== 0) return false;
        if (filtroEstado !== "" && p.estado !== Number(filtroEstado)) return false;
        return true;
      }),
    [productos, filtroCategoria, filtroStock, filtroEstado]
  );

  const abrirCrear = () => {
    detenerCamara();
    setEditId(null);
    setCodigo("");
    setNombre("");
    setCategoria("repuesto");
    setStock("0");
    setPrecioCompra("");
    setPrecioVenta("");
    setPreviewImg(null);
    setImagenFile(null);
    setModalOpen(true);
  };

  const abrirEditar = (p: ProductoRow) => {
    detenerCamara();
    setEditId(p.id);
    setCodigo(p.codigo || "");
    setNombre(p.nombre);
    setCategoria(p.categoria || "repuesto");
    setStock(String(p.stock));
    setPrecioCompra(String(p.precio_compra));
    setPrecioVenta(String(p.precio_venta));
    setPreviewImg(
      p.imagen
        ? p.imagen.startsWith("data:") ||
          p.imagen.startsWith("http") ||
          p.imagen.startsWith("/")
          ? p.imagen
          : `/uploads/productos/${p.imagen}`
        : null
    );
    setImagenFile(null);
    setModalOpen(true);
  };

  const cerrarModalProducto = () => {
    detenerCamara();
    setModalOpen(false);
  };

  const autogenerarCodigo = async () => {
    setGeneratingCode(true);
    try {
      const res = await fetch(
        `/api/productos/codigo?categoria=${encodeURIComponent(categoria)}`
      );
      const data = await res.json();
      if (res.ok && data.codigo) {
        setCodigo(data.codigo);
      } else {
        alertaError(data.error || "No se pudo generar el código.");
      }
    } catch {
      alertaError("Error de conexión al generar el código.");
    } finally {
      setGeneratingCode(false);
    }
  };

  const iniciarCamara = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      alertaError("Tu navegador no soporta acceso directo a la cámara.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCamaraActiva(true);
    } catch {
      alertaError(
        "No se pudo acceder a la cámara. Verifica los permisos o que haya una cámara conectada."
      );
    }
  };

  const capturarFoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const width = video.videoWidth || 800;
    const height = video.videoHeight || 600;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `captura_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        setImagenFile(file);
        setPreviewImg(canvas.toDataURL("image/jpeg", 0.9));
        detenerCamara();
      },
      "image/jpeg",
      0.92
    );
  };

  const abrirAjuste = (p: ProductoRow) => {
    setAjusteProd(p);
    setAjusteTipo("entrada");
    setAjusteCantidad("1");
    setAjusteMotivo("");
    setAjusteOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagenFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewImg(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (codigoDuplicado) {
      alertaError(`El código "${codigo.trim().toUpperCase()}" ya existe en otro producto.`);
      return;
    }
    setLoading(true);

    try {
      const fd = new FormData();
      if (editId) fd.append("id", String(editId));
      fd.append("codigo", codigo);
      fd.append("nombre", nombre);
      fd.append("categoria", categoria);
      fd.append("stock", stock);
      fd.append("precio_compra", precioCompra || "0");
      fd.append("precio_venta", precioVenta || "0");
      if (imagenFile) fd.append("imagen", imagenFile);

      const res = await fetch("/api/productos", {
        method: editId ? "PUT" : "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al guardar.");
      } else {
        setModalOpen(false);
        detenerCamara();
        alertaExito(
          editId
            ? "Producto actualizado."
            : "Producto guardado correctamente."
        );
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const handleAjuste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ajusteProd) return;
    setLoading(true);

    try {
      const res = await fetch("/api/productos/ajustar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ajusteProd.id,
          tipo: ajusteTipo,
          cantidad: Number(ajusteCantidad),
          motivo: ajusteMotivo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al ajustar stock.");
      } else {
        setAjusteOpen(false);
        alertaExito("Stock ajustado y movimiento registrado en Kardex.");
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const cambiarEstado = async (id: number, nuevoEstado: number) => {
    const ok = await confirmarAccion({
      titulo: `¿${nuevoEstado === 1 ? "Activar" : "Desactivar"} producto?`,
      texto: "¿Confirmas el cambio de estado de este producto?",
      textoConfirmar: nuevoEstado === 1 ? "Sí, activar" : "Sí, desactivar",
      peligro: nuevoEstado === 0,
    });
    if (!ok) return;
    mostrarCargando("Actualizando producto...", "Guardando el nuevo estado.");
    try {
      const res = await fetch("/api/productos/estado", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, nuevo_estado: nuevoEstado }),
      });
      if (res.ok) {
        alertaExito("Estado del producto actualizado.");
        router.refresh();
      } else {
        alertaError("Error al cambiar el estado.");
      }
    } catch {
      alertaError("Error de conexión al cambiar el estado.");
    }
  };

  const columns: ColumnDef<ProductoRow>[] = [
    {
      key: "imagen",
      header: "Imagen",
      sortable: false,
      exportValue: (p) => p.imagen || "",
      render: (p) =>
        p.imagen ? (
          <img
            src={
              p.imagen.startsWith("data:") ||
              p.imagen.startsWith("http") ||
              p.imagen.startsWith("/")
                ? p.imagen
                : `/uploads/productos/${p.imagen}`
            }
            alt={p.nombre}
            className="h-11 w-11 rounded-lg border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
            <i className="fa-regular fa-image" />
          </div>
        ),
    },
    {
      key: "codigo",
      header: "Código",
      exportValue: (p) => p.codigo,
      render: (p) => (
        <strong className="font-mono text-slate-900">{p.codigo}</strong>
      ),
    },
    {
      key: "nombre",
      header: "Nombre",
      exportValue: (p) => p.nombre,
      render: (p) => (
        <div className={p.estado === 0 ? "opacity-60" : ""}>
          <div className="font-bold text-slate-900">{p.nombre}</div>
          {p.stock <= 5 && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[0.7rem] font-bold text-red-600">
              <i className="fa-solid fa-triangle-exclamation" /> Stock Crítico
            </span>
          )}
        </div>
      ),
    },
    {
      key: "categoria",
      header: "Categoría",
      exportValue: (p) => p.categoria,
      render: (p) => (
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
          {p.categoria}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Stock",
      exportValue: (p) => p.stock,
      render: (p) => (
        <span
          className={`inline-flex min-w-[36px] items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
            p.stock > 5
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-600"
          }`}
        >
          {p.stock}
        </span>
      ),
    },
    {
      key: "precio_venta",
      header: "Precio Venta",
      exportValue: (p) => p.precio_venta,
      render: (p) => (
        <span className="font-mono font-bold text-slate-900">
          {simboloMoneda} {p.precio_venta.toFixed(2)}
        </span>
      ),
    },
    {
      key: "acciones",
      header: "Acciones",
      sortable: false,
      className: "text-right",
      render: (p) => (
        <div className="inline-flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => abrirEditar(p)}
            title="Editar Producto"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-pen" />
          </button>
          {p.estado === 1 && (
            <button
              type="button"
              onClick={() => abrirAjuste(p)}
              title="Ajustar Stock (Kardex)"
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition hover:bg-amber-50"
            >
              <i className="fa-solid fa-arrow-right-arrow-left" />
            </button>
          )}
          <Link
            href={`/productos/historial?id=${p.id}`}
            title="Ver Historial Kardex"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 no-underline transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-list-ul" />
          </Link>
          {p.estado === 1 ? (
            <button
              type="button"
              onClick={() => cambiarEstado(p.id, 0)}
              title="Desactivar"
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
            >
              <i className="fa-solid fa-ban" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => cambiarEstado(p.id, 1)}
              title="Activar"
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-50"
            >
              <i className="fa-solid fa-check" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="px-1 py-1.5">
      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6 sm:flex-wrap sm:gap-4">
        <div className="min-w-0">
          <h1
            className="mb-0 text-[1.15rem] font-extrabold leading-tight tracking-[-0.5px] text-slate-900 sm:mb-0.5 sm:text-[1.45rem] md:text-[1.85rem]"
            style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
          >
            Inventario de Productos
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Control de existencias, repuestos, precios y movimientos de Kardex
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-plus" />
          <span>Nuevo Producto</span>
        </button>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={productosFiltrados}
          columns={columns}
          exportTitle="inventario_taller"
          searchPlaceholder="Buscar producto o código..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Categoría
                </label>
                <select
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todas</option>
                  <option value="repuesto">Repuestos de Motor</option>
                  <option value="frenos">Frenos y Suspensión</option>
                  <option value="fluidos">Lubricantes y Fluidos</option>
                  <option value="filtros">Filtros</option>
                  <option value="electrico">Sistema Eléctrico</option>
                  <option value="accesorio">Accesorios</option>
                  <option value="servicio">Mano de Obra / Servicios</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Nivel de Stock
                </label>
                <select
                  value={filtroStock}
                  onChange={(e) => setFiltroStock(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="critico">Stock Crítico (&le; 5)</option>
                  <option value="normal">Stock Normal (&gt; 5)</option>
                  <option value="agotado">Agotados (0)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Estado
                </label>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="1">Activos</option>
                  <option value="0">Inactivos</option>
                </select>
              </div>
              {(filtroCategoria || filtroStock || filtroEstado) && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroCategoria("");
                    setFiltroStock("");
                    setFiltroEstado("");
                  }}
                  className="col-span-2 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:w-auto"
                >
                  <i className="fa-solid fa-xmark mr-1" /> Limpiar
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* Modal Producto */}
      <Modal
        open={modalOpen}
        onClose={cerrarModalProducto}
        title={editId ? "Editar Producto" : "Nuevo Producto"}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="space-y-4 md:col-span-8">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="md:col-span-5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="block text-[0.82rem] font-semibold text-slate-600">
                      Código *
                    </label>
                    <button
                      type="button"
                      onClick={autogenerarCodigo}
                      disabled={generatingCode}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-[#ff5500] transition hover:bg-orange-100 disabled:opacity-60"
                      title="Generar código único automáticamente"
                    >
                      {generatingCode ? (
                        <>
                          <i className="fa-solid fa-circle-notch fa-spin" /> Generando...
                        </>
                      ) : (
                        <>
                          <i className="fa-solid fa-wand-magic-sparkles" /> Autogenerar
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (codigoDuplicado) {
                          alertaError(
                            `El código "${codigo.trim().toUpperCase()}" ya está en uso.`
                          );
                          return;
                        }
                        nombreInputRef.current?.focus();
                      }
                    }}
                    placeholder="Ej: REP-001"
                    required
                    className={`w-full rounded-xl border-[1.5px] bg-slate-50 px-3.5 py-2.5 text-[0.92rem] font-mono text-slate-800 outline-none focus:bg-white focus:ring-[3px] ${
                      codigoDuplicado
                        ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
                        : "border-slate-200 focus:border-[#ff6a00] focus:ring-[#ff6a00]/10"
                    }`}
                  />
                  {codigoDuplicado && (
                    <small className="mt-1 block text-[11px] font-semibold text-red-600">
                      Este código ya está en uso.
                    </small>
                  )}
                </div>
                <div className="md:col-span-7">
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Nombre del Producto *
                  </label>
                  <input
                    ref={nombreInputRef}
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Filtro de Aceite Sintético"
                    required
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Categoría Automotriz
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  >
                    <option value="repuesto">Repuestos de Motor</option>
                    <option value="frenos">Frenos y Suspensión</option>
                    <option value="fluidos">Lubricantes y Fluidos</option>
                    <option value="filtros">Filtros (Aceite, Aire, Combustible)</option>
                    <option value="electrico">Sistema Eléctrico y Baterías</option>
                    <option value="accesorio">Accesorios y Carrocería</option>
                    <option value="servicio">Mano de Obra / Servicios</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Stock Inicial
                  </label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    readOnly={Boolean(editId)}
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none read-only:bg-slate-100 focus:border-[#ff6a00] focus:bg-white"
                  />
                  <small className="mt-1 block text-[0.72rem] text-slate-500">
                    Solo editable al crear nuevo registro.
                  </small>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Precio Compra
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={precioCompra}
                    onChange={(e) => setPrecioCompra(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                    Precio Venta *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={precioVenta}
                    onChange={(e) => setPrecioVenta(e.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
                  />
                </div>
              </div>
            </div>

            <div className="text-center md:col-span-4">
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Fotografía / Imagen
              </label>
              <div className="mb-2.5 flex min-h-[156px] items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-2">
                {camaraActiva ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="max-h-[144px] w-full rounded-xl bg-black object-cover"
                  />
                ) : previewImg ? (
                  <img
                    src={previewImg}
                    alt="Preview"
                    className="max-h-[136px] rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-400">
                    <i className="fa-regular fa-image text-2xl" />
                    <span className="text-xs">Sin Imagen</span>
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {camaraActiva ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={capturarFoto}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <i className="fa-solid fa-camera" /> Capturar
                  </button>
                  <button
                    type="button"
                    onClick={detenerCamara}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <i className="fa-solid fa-upload text-slate-500" /> Subir
                  </button>
                  <button
                    type="button"
                    onClick={iniciarCamara}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-700 shadow-2xs hover:bg-blue-100"
                  >
                    <i className="fa-solid fa-camera" /> Cámara
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={cerrarModalProducto}
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-5 py-2 text-sm font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] disabled:opacity-70"
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <i className="fa-solid fa-floppy-disk" />
                  <span>Guardar Producto</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Ajuste Kardex */}
      <Modal
        open={ajusteOpen}
        onClose={() => setAjusteOpen(false)}
        title="Ajustar Inventario (Kardex)"
      >
        <form onSubmit={handleAjuste} className="space-y-4">
          {ajusteProd && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="mb-1 block text-xs text-slate-500">
                Producto Seleccionado:
              </span>
              <h6 className="m-0 font-bold text-slate-900">
                {ajusteProd.codigo} — {ajusteProd.nombre} (Stock Actual:{" "}
                {ajusteProd.stock})
              </h6>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Tipo de Movimiento
              </label>
              <select
                value={ajusteTipo}
                onChange={(e) =>
                  setAjusteTipo(e.target.value as "entrada" | "salida")
                }
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              >
                <option value="entrada">ENTRADA (Compras / Ingreso)</option>
                <option value="salida">SALIDA (Merma / Uso)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Cantidad
              </label>
              <input
                type="number"
                min={1}
                value={ajusteCantidad}
                onChange={(e) => setAjusteCantidad(e.target.value)}
                required
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Motivo / Detalle *
            </label>
            <textarea
              rows={2}
              value={ajusteMotivo}
              onChange={(e) => setAjusteMotivo(e.target.value)}
              placeholder="Ej: Compra Factura F001 / Repuesto dañado en taller"
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setAjusteOpen(false)}
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-5 py-2 text-sm font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] disabled:opacity-70"
            >
              <i className="fa-solid fa-check" />
              <span>{loading ? "Registrando..." : "Registrar Movimiento"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
