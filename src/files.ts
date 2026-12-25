import JSZip from "jszip";
import { ZipReader, Uint8ArrayReader } from "@zip.js/zip.js";
import Papa from "papaparse";
import { db, table, atomic, uid } from "./core.ts";
import { FSRSVersion } from "ts-fsrs";
const csv = (r: any[]) => "\ufeff" + Papa.unparse(r, { escapeFormulae: true });
export const fileName = (d = new Date()) =>
  "TangoJuku_Backup_" + d.toISOString().slice(0, 10) + ".zip";
export async function openZip(file: Blob) {
  if (file.size > 300e6) throw Error("ZIP exceeds 300 MB.");
  const data = await file.arrayBuffer(),
    reader = new ZipReader(new Uint8ArrayReader(new Uint8Array(data)));
  let size = 0,
    count = 0;
  const names = new Set();
  try {
    for await (const e of reader.getEntriesGenerator()) {
      const name = e.filename;
      if (
        ++count > 100020 ||
        (size += e.uncompressedSize) > 500e6 ||
        e.encrypted ||
        names.has(name) ||
        /^(\/|[a-z]:)|\\|(^|\/)\.\.(\/|$)/i.test(name)
      )
        throw Error("Unsafe, duplicate or oversized ZIP entry.");
      names.add(name);
    }
  } finally {
    await reader.close();
  }
  return JSZip.loadAsync(data, { checkCRC32: true });
}
export async function preview(file: File) {
  if (file.size > 300e6) throw Error("File exceeds 300 MB.");
  const zip = /\.csv$/i.test(file.name)
    ? new JSZip().file("vocabulary.csv", await file.text())
    : await openZip(file);
  const paths = Object.keys(zip.files),
    path =
      paths.find((p) => /(^|\/)vocabulary\.csv$/i.test(p)) ||
      paths.find((p) => /\.csv$/i.test(p));
  if (!path) throw Error("No CSV found.");
  const base = path.slice(0, path.lastIndexOf("/") + 1);
  const manifest = JSON.parse(
    (await zip.file(base + "manifest.json")?.async("string")) || "{}",
  );
  if (manifest.format) throw Error("Use Restore Backup for this file.");
  const parsed = Papa.parse<Record<string, string>>(
    await zip.file(path).async("string"),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
    },
  );
  const headers = parsed.meta.fields || [];
  const audio = paths.filter((p) => /\.(mp3|wav|m4a|ogg|aac)$/i.test(p));
  return {
    zip,
    base,
    manifest,
    audio,
    parsed,
    headers,
    name: String(
      manifest.name ||
        manifest.deck_name ||
        file.name.replace(/\.(zip|csv)$/i, ""),
    ),
    size: file.size,
  };
}
export function mapRows(p: any, de: string, en: string, existing: any[]) {
  const invalid = new Set(p.parsed.errors.map((e) => e.row));
  const keys = new Set(existing.map((w) => w.key)),
    seen = new Set(),
    rows = [],
    errors = p.parsed.errors.map(
      (e) => "Row " + (e.row + 2) + " · " + e.message,
    );
  let duplicates = 0;
  p.parsed.data.forEach((r, i) => {
    const german = r[de]?.trim(),
      english = r[en]?.trim();
    if (!german || !english || de === en || invalid.has(i)) {
      errors.push("Row " + (i + 2) + " · Missing or invalid fields");
      return;
    }
    const key = r.id?.trim()
      ? "id:" + r.id.trim()
      : "pair:" + JSON.stringify([german.normalize(), english.normalize()]);
    if (seen.has(key)) {
      errors.push("Row " + (i + 2) + " · Duplicate key");
      duplicates++;
      return;
    }
    seen.add(key);
    if (keys.has(key)) duplicates++;
    rows.push({ key, german, english, raw: r, order: i });
  });
  return { rows, errors, duplicates };
}
// Match only recordings for unchanged entries. Never attach a recording by row position.
export function audioUpdates(p, rows, words) {
  const byKey = new Map<string, any>(words.map((w) => [w.key, w]));
  const paths = new Set(p.audio);
  const matched = new Set<string>();
  for (const row of rows) {
    const old = byKey.get(row.key);
    if (!old || old.german !== row.german || old.english !== row.english)
      continue;
    for (const [field, code] of [
      ["german", "de"],
      ["english", "en"],
    ]) {
      const raw = old.raw;
      if (!raw?.["audio_" + field] && !raw?.id) continue;
      const path =
        p.base +
        (raw["audio_" + field] || "audio/" + raw.id + "_" + code + ".mp3");
      if (paths.has(path)) matched.add(path);
    }
  }
  return [...matched];
}
export async function saveDeck(p, rows, mode, selected) {
  const deck = mode === "Create New Deck" ? uid() : selected;
  const onlyAudio = mode === "Update Audio Only";
  const paths = onlyAudio
    ? audioUpdates(
        p,
        rows,
        await table("words").where("deck").equals(deck).toArray(),
      )
    : p.audio;
  if (onlyAudio && !paths.length)
    throw Error("No matching recordings. Select the corresponding deck first.");
  const assets = await Promise.all(
    paths.map(async (path) => ({
      id: deck + "/" + path.slice(p.base.length),
      deck,
      bytes: await p.zip.file(path).async("arraybuffer"),
    })),
  );
  await atomic(async () => {
    const old = new Map(
      (await table("words").where("deck").equals(deck).toArray()).map((w) => [
        w.key,
        w,
      ]),
    );
    if (mode === "Create New Deck")
      await table("decks").add({
        id: deck,
        name: p.name,
        manifest: p.manifest,
      });
    else if (!(await table("decks").get(deck))) throw Error("Select a deck.");
    if (onlyAudio) {
      const current = new Set(audioUpdates(p, rows, Array.from(old.values())));
      if (paths.some((path) => !current.has(path)))
        throw Error("The deck changed. Please try again.");
    } else
      await table("words").bulkPut(
        rows
          .filter((w) => mode !== "Skip Duplicates" || !old.has(w.key))
          .map((w) => ({
            ...w,
            id: old.get(w.key)?.id || uid(),
            deck,
            order: old.get(w.key)?.order ?? old.size + w.order,
          })),
      );
    if (assets.length) {
      const audio = table("audioAssets");
      const existing = new Set(
        mode === "Skip Duplicates"
          ? await audio.where("deck").equals(deck).primaryKeys()
          : [],
      );
      await audio.bulkPut(assets.filter((a) => !existing.has(a.id)));
    }
  });
  return deck;
}
const pathFor = (name: string) =>
  name.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase()) + ".csv";
export async function backup(audio = true, deck = "") {
  const zip = new JSZip(),
    counts = {},
    files = [];
  const snapshot = await db.transaction("r", db.tables, () =>
    Promise.all(
      db.tables.map((t) =>
        t.name === "audioAssets" && !audio
          ? []
          : !deck || t.name === "settings"
            ? t.toArray()
            : t.name === "decks"
              ? t.where("id").equals(deck).toArray()
              : t.where("deck").equals(deck).toArray(),
      ),
    ),
  );
  for (const [i, t] of db.tables.entries()) {
    const data = snapshot[i],
      path = pathFor(t.name);
    counts[t.name] = data.length;
    for (const r of data)
      if (r.blob) {
        const key = "audio/" + uid();
        zip.file(key, await r.blob.arrayBuffer());
        delete r.blob;
        r.asset = key;
      }
    zip.file(
      path,
      csv(data.map((r) => ({ id: r.id, record: JSON.stringify(r) }))),
    );
    files.push(path);
  }
  zip.file(
    "manifest.json",
    JSON.stringify({
      format: 1,
      app: "TangoJuku",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      fsrs: FSRSVersion,
      model: 6,
      counts,
      files: Object.keys(zip.files),
      partial: !!deck || !audio,
    }),
  );
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
export async function inspect(file: Blob) {
  const zip = await openZip(file);
  const m = JSON.parse(
    (await zip.file("manifest.json")?.async("string")) || "{}",
  );
  if (
    m.format !== 1 ||
    !m.counts ||
    typeof m.partial !== "boolean" ||
    !Number.isFinite(Date.parse(m.timestamp))
  )
    throw Error("Unsupported backup format.");
  const all: any = {};
  for (const t of db.tables) {
    const text = await zip.file(pathFor(t.name))?.async("string");
    if (text === undefined) throw Error("Missing " + t.name);
    const data = Papa.parse<any>(text, {
      header: true,
      skipEmptyLines: true,
    }).data.map((r) => JSON.parse(r.record));
    if (
      data.length !== m.counts[t.name] ||
      new Set(data.map((r) => r.id)).size !== data.length
    )
      throw Error("Invalid records in " + t.name);
    for (const r of data) {
      if (typeof r.id !== "string" || !r.id) throw Error("Invalid ID.");
      if (t.name === "audioAssets") {
        r.bytes = await zip.file(r.asset).async("arraybuffer");
        delete r.asset;
      }
    }
    all[t.name] = data;
  }
  const decks = new Set(all.decks.map((d) => d.id)),
    words = new Set(all.words.map((w) => w.id));
  for (const t of db.tables)
    if (!["settings", "decks"].includes(t.name))
      for (const r of all[t.name])
        if (!decks.has(r.deck)) throw Error("Missing deck.");
  for (const w of all.words)
    if (!w.german || !w.english) throw Error("Invalid word.");
  for (const r of [...all.cardStates, ...all.reviewLogs])
    if (!words.has(r.card_id || r.id)) throw Error("Missing word.");
  for (const r of all.cardStates)
    if (!Number.isFinite(r.due) || !r.card?.last_review)
      throw Error("Invalid schedule.");
  for (const s of all.studySessions)
    if (!s.jobs.every((j) => j.ids.every((id) => words.has(id))))
      throw Error("Invalid session.");
  for (const r of all.settings)
    if (
      !Number.isInteger(r.interval) ||
      r.interval <= 0 ||
      !Number.isInteger(r.group) ||
      r.group <= 0 ||
      !Array.isArray(r.weights)
    )
      throw Error("Invalid settings.");
  for (const s of all.studySessions)
    if (!(s.config?.group > 0 && s.config?.interval > 0))
      throw Error("Invalid batch.");
  for (const l of all.listeningState)
    if (!l.queue.every((id) => words.has(id)))
      throw Error("Invalid listening queue.");
  return { m, all, size: file.size };
}
export async function restore({ m, all }, replace = false) {
  if (replace && m.partial)
    throw Error("Only full backups support replacement.");
  await atomic(async () => {
    for (const t of db.tables) {
      const data = all[t.name];
      if (replace) await t.clear();
      const keys = new Set(await t.toCollection().primaryKeys());
      await t.bulkAdd(data.filter((r) => !keys.has(r.id)));
    }
  });
}
export async function exportDeck(d, words) {
  const z = new JSZip();
  z.file("manifest.json", JSON.stringify({ ...d.manifest, name: d.name }));
  const rows = words.map((w) => ({
    ...w.raw,
    german: w.german,
    english: w.english,
  }));
  const fields = [...new Set<string>(rows.flatMap((r) => Object.keys(r)))];
  z.file(
    "vocabulary.csv",
    "\ufeff" + Papa.unparse(rows, { columns: fields, escapeFormulae: true }),
  );
  for (const a of await table("audioAssets")
    .where("deck")
    .equals(d.id)
    .toArray())
    z.file(a.id.slice(d.id.length + 1), await a.blob.arrayBuffer());
  return z.generateAsync({ type: "blob" });
}
