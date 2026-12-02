import postgres from "postgres";

const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

export function db() {
  if (!g.__sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL belum diatur");
    g.__sql = postgres(url, { max: 5, prepare: false, onnotice: () => {} });
  }
  return g.__sql;
}
