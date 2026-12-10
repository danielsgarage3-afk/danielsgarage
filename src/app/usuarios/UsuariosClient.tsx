"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import DataTable, { type ColumnDef } from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import {
  confirmarAccion,
  mostrarCargando,
  alertaExito,
  alertaError,
} from "@/lib/alerts";

export interface UsuarioRow extends Record<string, unknown> {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  estado: number;
}

interface UsuariosClientProps {
  usuarios: UsuarioRow[];
  currentUserId: number;
}

export default function UsuariosClient({
  usuarios,
  currentUserId,
}: UsuariosClientProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("tecnico");
  const [loading, setLoading] = useState(false);
  const [filtroRol, setFiltroRol] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");

  const usuariosFiltrados = useMemo(
    () =>
      usuarios.filter((u) => {
        if (filtroRol && u.rol !== filtroRol) return false;
        if (filtroEstado !== "" && u.estado !== Number(filtroEstado)) return false;
        return true;
      }),
    [usuarios, filtroRol, filtroEstado]
  );

  const abrirCrear = () => {
    setEditId(null);
    setNombre("");
    setEmail("");
    setPassword("");
    setRol("tecnico");
    setModalOpen(true);
  };

  const abrirEditar = (u: UsuarioRow) => {
    setEditId(u.id);
    setNombre(u.nombre);
    setEmail(u.email);
    setPassword("");
    setRol(u.rol || "tecnico");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/usuarios", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editId ? { id: editId } : {}),
          nombre,
          email,
          password,
          rol,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al guardar.");
      } else {
        setModalOpen(false);
        alertaExito(
          editId
            ? "Datos de acceso actualizados."
            : "Usuario creado correctamente en el sistema."
        );
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  };

  const cambiarEstado = async (u: UsuarioRow, nuevoEstado: number) => {
    const accion = nuevoEstado === 1 ? "activar" : "bloquear";
    const ok = await confirmarAccion({
      titulo: `¿${nuevoEstado === 1 ? "Activar" : "Bloquear"} acceso?`,
      texto: `¿Confirmas que deseas ${accion} el acceso de ${u.nombre}?`,
      textoConfirmar: nuevoEstado === 1 ? "Sí, activar" : "Sí, bloquear",
      peligro: nuevoEstado === 0,
    });
    if (!ok) return;
    mostrarCargando("Actualizando acceso...", `Guardando cambios para ${u.nombre}.`);
    try {
      const res = await fetch("/api/usuarios/estado", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, nuevo_estado: nuevoEstado }),
      });
      const data = await res.json();
      if (!res.ok) {
        alertaError(data.error || "Error al cambiar estado.");
      } else {
        alertaExito("Estado de acceso actualizado.");
        router.refresh();
      }
    } catch {
      alertaError("Error de conexión al cambiar estado.");
    }
  };

  const columns: ColumnDef<UsuarioRow>[] = [
    {
      key: "nombre",
      header: "Nombre / Colaborador",
      exportValue: (u) => u.nombre,
      render: (u) => {
        const initials = u.nombre.slice(0, 2).toUpperCase();
        const avatarGrad =
          u.rol === "tecnico"
            ? "from-sky-600 to-sky-700 shadow-sky-600/35"
            : u.rol === "vendedor"
            ? "from-emerald-600 to-emerald-500 shadow-emerald-600/35"
            : "from-[#ff5500] to-[#ff7700] shadow-[#ff5500]/35";
        return (
          <div className={`flex items-center gap-3 ${u.estado === 0 ? "opacity-60" : ""}`}>
            <div
              className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGrad} text-[0.82rem] font-extrabold text-white shadow-md`}
            >
              {initials}
            </div>
            <div>
              <div className="font-bold text-slate-900">{u.nombre}</div>
              <small className="text-xs text-slate-500">
                ID: #{String(u.id).padStart(3, "0")}
              </small>
            </div>
          </div>
        );
      },
    },
    {
      key: "email",
      header: "Email / Usuario",
      exportValue: (u) => u.email,
      render: (u) => (
        <span className="font-medium text-slate-800">
          <i className="fa-regular fa-envelope mr-1.5 text-xs text-slate-400" />
          {u.email}
        </span>
      ),
    },
    {
      key: "rol",
      header: "Rol Asignado",
      exportValue: (u) => u.rol,
      render: (u) => {
        const styles =
          u.rol === "admin"
            ? { wrap: "bg-red-100 text-red-700", dot: "bg-red-500", label: "ADMINISTRADOR" }
            : u.rol === "tecnico"
            ? { wrap: "bg-sky-100 text-sky-700", dot: "bg-sky-600", label: "TÉCNICO" }
            : { wrap: "bg-green-100 text-green-700", dot: "bg-green-500", label: "VENDEDOR" };
        return (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.74rem] font-bold uppercase tracking-wide ${styles.wrap}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
            {styles.label}
          </span>
        );
      },
    },
    {
      key: "estado",
      header: "Estado de Acceso",
      exportValue: (u) => (u.estado === 1 ? "Activo" : "Bloqueado"),
      render: (u) =>
        u.estado === 1 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <i className="fa-solid fa-circle-check" /> Activo
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
            <i className="fa-solid fa-lock" /> Bloqueado
          </span>
        ),
    },
    {
      key: "acciones",
      header: "Acciones",
      sortable: false,
      className: "text-right",
      render: (u) => (
        <div className="inline-flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => abrirEditar(u)}
            title="Editar Datos"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-slate-50"
          >
            <i className="fa-solid fa-pen" />
          </button>
          {u.id !== currentUserId &&
            (u.estado === 1 ? (
              <button
                type="button"
                onClick={() => cambiarEstado(u, 0)}
                title="Bloquear Acceso"
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
              >
                <i className="fa-solid fa-lock" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => cambiarEstado(u, 1)}
                title="Permitir Acceso"
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-50"
              >
                <i className="fa-solid fa-lock-open" />
              </button>
            ))}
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
            Gestión de Personal
          </h1>
          <p className="mb-0 hidden text-[0.88rem] font-medium text-slate-500 sm:block">
            Administración de cuentas de acceso, roles y permisos de colaboradores
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-br from-[#ff5500] to-[#ff7700] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(255,85,0,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(255,85,0,0.45)] sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5 sm:text-[0.9rem]"
        >
          <i className="fa-solid fa-user-plus" />
          <span>Nuevo Usuario</span>
        </button>
      </div>

      <div className="rounded-[20px] border-[1.5px] border-slate-100 bg-white p-4 shadow-[0_10px_30px_-4px_rgba(15,23,42,0.04)] md:p-6">
        <DataTable
          data={usuariosFiltrados}
          columns={columns}
          exportTitle="personal_taller"
          searchPlaceholder="Buscar colaborador..."
          filters={
            <div className="grid w-full grid-cols-2 items-end gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
                  Rol
                </label>
                <select
                  value={filtroRol}
                  onChange={(e) => setFiltroRol(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#ff5500] sm:w-auto"
                >
                  <option value="">Todos</option>
                  <option value="admin">Administrador</option>
                  <option value="tecnico">Técnico</option>
                  <option value="vendedor">Vendedor</option>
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
                  <option value="0">Bloqueados</option>
                </select>
              </div>
              {(filtroRol || filtroEstado !== "") && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroRol("");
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Editar Usuario" : "Nuevo Usuario"}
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
              placeholder="Ej: Roberto Gómez Mendoza"
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Correo Electrónico (Login) *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@taller.com"
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Contraseña de Acceso
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required={!editId}
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            />
            <small className="mt-1 block text-xs text-slate-500">
              {editId
                ? "Dejar en blanco si deseas mantener la contraseña actual."
                : "Obligatoria para nuevos usuarios."}
            </small>
          </div>
          <div>
            <label className="mb-1.5 block text-[0.82rem] font-semibold text-slate-600">
              Rol y Nivel de Permisos *
            </label>
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value)}
              required
              className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[0.92rem] text-slate-800 outline-none focus:border-[#ff6a00] focus:bg-white focus:ring-[3px] focus:ring-[#ff6a00]/10"
            >
              <option value="tecnico">Técnico (Órdenes y Diagnósticos)</option>
              <option value="vendedor">Vendedor (Punto de Venta y Clientes)</option>
              <option value="admin">Administrador (Control Total del Sistema)</option>
            </select>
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
                  <span>Guardar Usuario</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
