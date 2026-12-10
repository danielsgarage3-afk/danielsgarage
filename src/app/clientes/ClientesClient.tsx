"use client";

import { useState, useMemo } from "react";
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

export interface ClienteRow extends Record<string, unknown> {
  id: number;
  nombre: string;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  estado: number;
}

interface ClientesClientProps {
  clientes: ClienteRow[];
}

export default function ClientesClient({ clientes }: ClientesClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [direccion, setDireccion] = useState("");
  const [loading, setLoading] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("");

  const clientesFiltrados = useMemo(
    () =>
      clientes.filter(
        (c) => filtroEstado === "" || c.estado === Number(filtroEstado)
      ),
    [clientes, filtroEstado]
  );

  const abrirCrear = () => {
    setEditId(null);
    setNombre("");
    setTelefono("");
    setEmail("");
    setDireccion("");
    setModalOpen(true);
  };

  const abrirEditar = (c: ClienteRow) => {
    setEditId(c.id);
    setNombre(c.nombre);
    setTelefono(c.telefono || "");
    setEmail(c.email || "");
    setDireccion(c.direccion || "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/clientes", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editId ? { id: editId } : {}),
          nombre,
          telefono,
          email,
          direccion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al guardar.");
      } else {
        setModalOpen(false);
        alertaExito(
          editId
            ? "Datos del cliente actualizados."
            : "Cliente registrado exitosamente."
        );
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const cambiarEstado = async (c: ClienteRow, nuevoEstado: number) => {
    const accion = nuevoEstado === 1 ? "activar" : "desactivar";
    const ok = await confirmarAccion({
      titulo: `¿${nuevoEstado === 1 ? "Activar" : "Desactivar"} cliente?`,
      texto: `¿Deseas ${accion} al cliente "${c.nombre}"?`,
      textoConfirmar: nuevoEstado === 1 ? "Sí, activar" : "Sí, desactivar",
      peligro: nuevoEstado === 0,
    });
    if (!ok) return;

    mostrarCargando("Actualizando estado...", `Guardando cambios para ${c.nombre}.`);
    try {
      const res = await fetch("/api/clientes/estado", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: c.id, nuevo_estado: nuevoEstado }),
      });
      if (res.ok) {
        alertaExito("El estado del cliente ha cambiado.");
        router.refresh();
      } else {
        alertaError("Error al cambiar el estado.");
      }
    } catch {
      alertaError("Error de conexión al cambiar el estado.");
    }
  };

  const columns: ColumnDef<ClienteRow>[] = [
    {
      key: "nombre",
      header: "Cliente",
      exportValue: (c) => c.nombre,
      render: (c) => {
        const initials = c.nombre.slice(0, 2).toUpperCase();
        return (
          <div className={`flex items-center gap-3 ${c.estado === 0 ? "opacity-60" : ""}`}>
            <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff5500] to-[#ff7700] text-[0.82rem] font-extrabold text-white shadow-md shadow-[#ff5500]/30">
              {initials}
            </div>
            <div>
              <div className="font-bold text-slate-900">{c.nombre}</div>
              <small className="text-xs text-slate-500">
                <i className="fa-solid fa-location-dot mr-1 opacity-75" />
                {c.direccion || "Sin dirección registrada"}
              </small>
            </div>
          </div>
        );
      },
    },
    {
      key: "telefono",
      header: "Teléfono",
      exportValue: (c) => c.telefono || "—",
      render: (c) => (
        <span className="font-medium text-slate-800">
          <i className="fa-solid fa-phone mr-1.5 text-xs text-slate-400" />
          {c.telefono || "—"}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      exportValue: (c) => c.email || "—",
      render: (c) => (
        <span className="text-slate-500">
          <i className="fa-regular fa-envelope mr-1.5 text-xs text-slate-400" />
          {c.email || "—"}
        </span>
      ),
    },
    {
      key: "estado",
      header: "Estado",
      exportValue: (c) => (c.estado === 1 ? "Activo" : "Inactivo"),
      render: (c) =>
        c.estado === 1 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            Activo
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
            Inactivo
          </span>
        ),
    },
    {
      key: "acciones",
      header: "Acciones",
      sortable: false,
      className: "text-right",
      render: (c) => (
        <div className="inline-flex justify-end gap-1.5">
          <Link
            href={`/clientes/perfil?id=${c.id}`}
            title="Ver Historial 360"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 no-underline transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-eye" />
          </Link>
          <button
            type="button"
            onClick={() => abrirEditar(c)}
            title="Editar Rápido"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-pen" />
          </button>
          {c.estado === 1 ? (
            <button
              type="button"
              onClick={() => cambiarEstado(c, 0)}
              title="Desactivar"
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
            >
              <i className="fa-solid fa-ban" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => cambiarEstado(c, 1)}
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
            Gestión de Clientes
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Directorio, historial y fidelización de propietarios y vehículos
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-plus" />
          <span>Nuevo Cliente</span>
        </button>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={clientesFiltrados}
          columns={columns}
          exportTitle="clientes_taller"
          searchPlaceholder="Buscar cliente..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div className="col-span-2 sm:col-span-1">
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
              {filtroEstado !== "" && (
                <button
                  type="button"
                  onClick={() => setFiltroEstado("")}
                  className="col-span-2 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:w-auto"
                >
                  <i className="fa-solid fa-xmark mr-1" /> Limpiar
                </button>
              )}
            </div>
          }
        />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Editar Cliente" : "Nuevo Cliente"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Nombre Completo *
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Juan Pérez Martínez"
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Teléfono *
              </label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: 987654321"
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
                Correo Electrónico
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cliente@correo.com"
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Dirección / Referencia
            </label>
            <input
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Ej: Av. Principal 123"
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
                  <span>Guardar Datos</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
