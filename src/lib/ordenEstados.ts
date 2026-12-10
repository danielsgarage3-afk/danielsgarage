export const ALLOWED_ORDEN_TRANSITIONS: Record<string, string[]> = {
  pendiente: ["diagnostico", "reparado", "entregado", "cancelado"],
  diagnostico: ["pendiente", "reparado", "entregado", "cancelado"],
  reparado: ["diagnostico", "entregado", "cancelado"],
  entregado: [],
  cancelado: [],
};

export function isFinalOrdenEstado(estado: string): boolean {
  return estado === "entregado" || estado === "cancelado";
}

export function canTransitionOrden(from: string, to: string): boolean {
  const allowed = ALLOWED_ORDEN_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}
