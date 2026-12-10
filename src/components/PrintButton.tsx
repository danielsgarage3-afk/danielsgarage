"use client";

export default function PrintButton({ label = "Imprimir / Guardar PDF" }: { label?: string }) {
  return (
    <div className="mb-4 flex justify-end gap-2 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#ff5500] px-4 py-2 text-sm font-bold text-white shadow hover:bg-[#e64d00]"
      >
        <i className="fa-solid fa-print" /> {label}
      </button>
    </div>
  );
}
