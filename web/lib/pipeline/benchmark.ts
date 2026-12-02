export type Benchmark = {
  ukLive?: { gPerKwh: number; indeks: string; waktu: string };
  emberIndonesia?: { gPerKwh: number; tahun: number };
};

async function json(url: string, ms = 6000): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

/** Data karbon global sebagai pembanding. Kegagalan API tidak menghentikan audit. */
export async function ambilBenchmark(): Promise<Benchmark> {
  const out: Benchmark = {};
  try {
    const d = (await json("https://api.carbonintensity.org.uk/intensity")) as {
      data: { from: string; intensity: { actual: number | null; forecast: number; index: string } }[];
    };
    const x = d.data[0];
    out.ukLive = { gPerKwh: x.intensity.actual ?? x.intensity.forecast, indeks: x.intensity.index, waktu: x.from };
  } catch {}
  if (process.env.EMBER_API_KEY) {
    try {
      const d = (await json(
        `https://api.ember-energy.org/v1/carbon-intensity/yearly?entity_code=IDN&api_key=${process.env.EMBER_API_KEY}`,
      )) as { data: { date: string; emissions_intensity_gco2_per_kwh: number }[] };
      const x = d.data[d.data.length - 1];
      if (x) out.emberIndonesia = { gPerKwh: x.emissions_intensity_gco2_per_kwh, tahun: Number(String(x.date).slice(0, 4)) };
    } catch {}
  }
  return out;
}
