// One-time import of US Census ZCTA Gazetteer coordinates into public.zip_codes.
// Runs only while app_settings.zip_import_open = 'true', then closes itself.
// To refresh: set zip_import_open to 'true', then call this function once.
import { strFromU8, unzipSync } from "npm:fflate@0.8.2";
import { createClient } from "npm:@supabase/supabase-js@2";

const SOURCES = [
  "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_zcta_national.zip",
  "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_zcta_national.zip",
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async () => {
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: gate } = await db.from("app_settings").select("value").eq("key", "zip_import_open").maybeSingle();
  if (gate?.value !== "true") return json({ error: "Import is closed" }, 403);

  let text = "";
  let source = "";
  const attempts: string[] = [];
  for (const url of SOURCES) {
    const res = await fetch(url);
    attempts.push(`${url} -> ${res.status}`);
    if (!res.ok) continue;
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const name = Object.keys(files).find((n) => n.toLowerCase().endsWith(".txt"));
    if (!name) continue;
    text = strFromU8(files[name]);
    source = url;
    break;
  }
  if (!text) return json({ error: "Could not download the Census file", attempts }, 502);

  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const delim = lines[0].includes("|") ? "|" : "\t";
  const header = lines[0].split(delim).map((h) => h.trim().toUpperCase());
  const iZip = header.indexOf("GEOID");
  const iLat = header.indexOf("INTPTLAT");
  const iLng = header.indexOf("INTPTLONG");
  if (iZip < 0 || iLat < 0 || iLng < 0) return json({ error: "Unexpected columns", header }, 500);

  const rows: { zip: string; lat: number; lng: number }[] = [];
  for (const line of lines.slice(1)) {
    const c = line.split(delim);
    const zip = c[iZip]?.trim() ?? "";
    const lat = Number(c[iLat]);
    const lng = Number(c[iLng]);
    if (/^\d{5}$/.test(zip) && Number.isFinite(lat) && Number.isFinite(lng)) {
      rows.push({ zip, lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 });
    }
  }

  for (let i = 0; i < rows.length; i += 2000) {
    const { error } = await db.from("zip_codes").upsert(rows.slice(i, i + 2000));
    if (error) return json({ error: error.message, at: i }, 500);
  }

  await db.from("app_settings").update({ value: "false" }).eq("key", "zip_import_open");
  return json({ source, imported: rows.length });
});
