"use client";

export default function Cetak() {
  return (
    <button onClick={() => window.print()} className="rounded-xl bg-aksen px-3 py-1.5 text-sm font-medium text-white hover:bg-aksen">
      Cetak / simpan PDF
    </button>
  );
}
