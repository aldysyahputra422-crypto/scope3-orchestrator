"use client";

export default function Cetak() {
  return (
    <button onClick={() => window.print()} className="rounded bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800">
      Cetak / simpan PDF
    </button>
  );
}
