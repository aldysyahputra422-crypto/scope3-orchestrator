import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const dir = join(__dirname, "..", "..", "supabase", "migrations");
const sql = postgres(process.env.DATABASE_URL!, { onnotice: () => {} });

(async () => {
  for (const f of readdirSync(dir).sort()) {
    await sql.unsafe(readFileSync(join(dir, f), "utf8"));
    console.log("ok", f);
  }
  await sql.end();
})();
