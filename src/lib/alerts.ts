import Swal from "sweetalert2";

interface ConfirmOptions {
  titulo: string;
  texto?: string;
  textoConfirmar?: string;
  peligro?: boolean;
}

/**
 * Displays a styled SweetAlert2 confirmation modal in Spanish.
 */
export async function confirmarAccion({
  titulo,
  texto,
  textoConfirmar = "Sí, continuar",
  peligro = false,
}: ConfirmOptions): Promise<boolean> {
  const result = await Swal.fire({
    title: titulo,
    text: texto,
    icon: peligro ? "warning" : "question",
    showCancelButton: true,
    confirmButtonText: textoConfirmar,
    cancelButtonText: "Cancelar",
    confirmButtonColor: peligro ? "#dc2626" : "#ff5500",
    cancelButtonColor: "#64748b",
    reverseButtons: true,
    focusCancel: peligro,
  });

  return result.isConfirmed;
}

export function mostrarCargando(
  titulo = "Procesando...",
  texto = "Por favor espera un momento."
): void {
  void Swal.fire({
    title: titulo,
    text: texto,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    didOpen: () => {
      Swal.showLoading();
    },
  });
}

export function cerrarCargando(): void {
  Swal.close();
}

export function alertaExito(mensaje: string): void {
  void Swal.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    title: mensaje,
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
  });
}

export function alertaError(mensaje: string): void {
  void Swal.fire({
    toast: true,
    position: "top-end",
    icon: "error",
    title: mensaje,
    showConfirmButton: false,
    timer: 4000,
    timerProgressBar: true,
  });
}
