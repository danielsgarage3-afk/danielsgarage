export interface WhatsAppOrdenParams {
  nombreSistema: string;
  ticketNum: string;
  estado: string;
  clienteNombre: string;
  vehiculoDesc: string;
  placa: string;
  fallaReportada: string;
  diagnostico: string;
  repuestos: {
    producto_nombre: string;
    cantidad: number;
    subtotal: number;
  }[];
  manoObra: number;
  total: number;
  simboloMoneda: string;
}

/**
 * Builds a dynamic, customer-friendly WhatsApp message tailored to the current order status.
 */
export function buildWhatsAppOrdenMessage({
  nombreSistema,
  ticketNum,
  estado,
  clienteNombre,
  vehiculoDesc,
  placa,
  fallaReportada,
  diagnostico,
  repuestos,
  manoObra,
  total,
  simboloMoneda,
}: WhatsAppOrdenParams): string {
  const vehiculoLinea = `${vehiculoDesc || "Vehículo"} (Placa: *${placa}*)`;
  const diagLimpio = diagnostico.trim();
  const fallaLimpia = fallaReportada.trim();

  const formatMoney = (val: number) => `${simboloMoneda}${val.toFixed(2)}`;

  const lineasResumenEconomico = (): string[] => {
    const out: string[] = [];
    if (repuestos.length > 0) {
      out.push("*Repuestos utilizados:*");
      repuestos.forEach((r) => {
        out.push(`• ${r.producto_nombre} (x${r.cantidad}): ${formatMoney(r.subtotal)}`);
      });
    }
    if (manoObra > 0) {
      out.push(`*Mano de obra / Servicio:* ${formatMoney(manoObra)}`);
    }
    out.push(`*Total:* ${formatMoney(total)}`);
    return out;
  };

  const lines: string[] = [
    `Hola *${clienteNombre}*, te saludamos de *${nombreSistema}*.`,
    `Orden: *#${ticketNum}* · Vehículo: ${vehiculoLinea}`,
    "",
  ];

  switch (estado) {
    case "pendiente":
      lines.push("📋 *Estado: PENDIENTE DE REVISIÓN*");
      lines.push("Tu vehículo ha ingresado correctamente a nuestro taller y se encuentra en espera de revisión técnica.");
      if (fallaLimpia) {
        lines.push("", `*Motivo de ingreso:* ${fallaLimpia}`);
      }
      lines.push("", "Te avisaremos en cuanto comencemos con el diagnóstico.");
      break;

    case "diagnostico":
      lines.push("🔎 *Estado: EN DIAGNÓSTICO*");
      lines.push("Nuestros técnicos ya están revisando tu vehículo para identificar la falla con precisión.");
      if (diagLimpio) {
        lines.push("", `*Hallazgos / Avance técnico:*\n${diagLimpio}`);
      }
      if (total > 0) {
        lines.push("", "*Presupuesto preliminar:*", ...lineasResumenEconomico());
      } else {
        lines.push("", "Apenas terminemos la evaluación te compartiremos el detalle y presupuesto.");
      }
      break;

    case "reparado":
      lines.push("✅ *Estado: REPARADO · LISTO PARA RETIRAR*");
      lines.push("¡Buenas noticias! Tu vehículo ya terminó su servicio y está listo para que pases a recogerlo.");
      if (diagLimpio) {
        lines.push("", `*Trabajo realizado:*\n${diagLimpio}`);
      }
      lines.push("", ...lineasResumenEconomico());
      lines.push("", "Escríbenos por aquí para coordinar la hora de entrega.");
      break;

    case "entregado":
      lines.push("🏁 *Estado: ENTREGADO*");
      lines.push("Confirmamos la entrega de tu vehículo. ¡Muchas gracias por confiar en nosotros!");
      if (diagLimpio) {
        lines.push("", `*Resumen del servicio:*\n${diagLimpio}`);
      }
      lines.push("", `*Total del servicio:* ${formatMoney(total)}`);
      lines.push("", "Ante cualquier consulta o seguimiento estamos a tu disposición.");
      break;

    case "cancelado":
      lines.push("🚫 *Estado: ORDEN ANULADA*");
      lines.push("Te informamos que esta orden de servicio ha sido anulada y no genera ningún cobro.");
      if (fallaLimpia) {
        lines.push("", `*Referencia:* ${fallaLimpia}`);
      }
      lines.push("", "Si deseas reagendar tu cita o tienes alguna duda, puedes responder a este mensaje.");
      break;

    default:
      lines.push(`*Estado actual:* ${estado.toUpperCase()}`);
      break;
  }

  return lines.join("\n");
}
