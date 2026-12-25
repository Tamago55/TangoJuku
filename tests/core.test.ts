import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  begin,
  advance,
  mark,
  undo,
  table,
  db,
  scheduler,
  shuffle,
} from "../src/core.ts";
import {
  preview,
  mapRows,
  saveDeck,
  backup,
  restore,
  inspect,
  fileName,
} from "../src/files.ts";
import { readFileSync } from "node:fs";
test("100 pre-test, ten groups, two checkpoints and final", () => {
  const ids = Array.from({ length: 100 }, (_, i) => String(i));
  let s = begin("d", ids, [], { ...defaults, shuffle: false });
  for (let i = 0; i < 100; i++) s = advance(s, false);
  assert.deepEqual(
    s.jobs
      .filter((j) => j.phase === "checkpoint_test")
      .map((j) => j.ids.length),
    [50, 50],
  );
  assert.equal(s.jobs.filter((j) => j.phase === "mini_test").length, 10);
  assert.equal(s.jobs.at(-1).ids.length, 100);
  for (let i = 0; i < 10; i++) s = advance(s, "read");
  s = advance(s, false);
  assert.equal(s.jobs[0].ids[4], "0");
  while (s.jobs.length)
    s = advance(s, s.jobs[0].phase === "initial_learning" ? "read" : true);
  assert.equal(s.correct, 300);
  assert.equal(new Set(shuffle(ids)).size, 100);
});
test("ZIP, FSRS, undo, legacy filename, merge, rollback and replacement", async () => {
  const p = await preview(
    new File([readFileSync("public/Sample.zip")], "test.zip"),
  );
  const { rows } = mapRows(p, "german", "english", []);
  assert.equal(rows[1].german, "die Straße");
  const deck = await saveDeck(p, rows, "Create New Deck", null);
  const w = (await table("words").toArray())[0];
  let s = begin(deck, [w.id], []);
  await table("studySessions").add(s);
  s = await mark(s, false, 300);
  s = await undo(s);
  assert.equal(await table("cardStates").count(), 0);
  assert.equal(await table("reviewLogs").count(), 0);
  assert.equal(s.jobs[0].ids[0], w.id);
  s = await mark(s, true, 400);
  const card = await table("cardStates").get(w.id);
  assert.ok(
    scheduler().retrievability(card.card, new Date(Date.now() + 7 * 86400000)) <
      1,
  );
  await table("settings").put(defaults);
  await table("audioAssets").put({
    id: deck + "/a",
    deck,
    blob: new Blob(["ok"]),
  });
  const zip = await backup();
  assert.match(fileName(), /^TangoJuku_Backup_\d{4}-\d{2}-\d{2}.zip$/);
  const b = await inspect(
    new File([zip], ["Taguchi", "Juku_Backup_2025-01-01.zip"].join("")),
  );
  await restore(b);
  assert.equal(await table("reviewLogs").count(), 1);
  const bad = structuredClone(b);
  bad.all.settings.push({});
  await assert.rejects(restore(bad, true));
  assert.equal(await table("words").count(), 5);
  for (const t of db.tables) await t.clear();
  await restore(b, true);
  assert.equal(await table("words").count(), 5);
  assert.equal(
    JSON.stringify(await table("cardStates").get(w.id)),
    JSON.stringify(card),
  );
  assert.equal(
    await (await table("audioAssets").toArray())[0].blob.text(),
    "ok",
  );
  assert.equal((await table("studySessions").get(s.id)).rev, s.rev);
  assert.deepEqual(await table("settings").get(defaults.id), defaults);
  await mark(await table("studySessions").get(s.id), true, 200);
});

test("audio-only replacement preserves words, reviews and schedule", async () => {
  const p = await preview(
    new File([readFileSync("public/Sample.zip")], "sample.zip"),
  );
  const { rows } = mapRows(p, "german", "english", []);
  const deck = await saveDeck(p, rows, "Create New Deck", null);
  const words = await table("words").where("deck").equals(deck).toArray();
  const session = begin(deck, [words[0].id], []);
  await table("studySessions").put(session);
  await mark(session, true, 250);
  const snapshot = () =>
    Promise.all(
      ["words", "cardStates", "reviewLogs", "studySessions"].map((k) =>
        table(k).where("deck").equals(deck).toArray(),
      ),
    );
  const before = await snapshot();
  const path = "audio/01_de.mp3";
  p.audio.push(path, "audio/unrelated.mp3");
  p.zip.file(path, "replacement");
  p.zip.file("audio/unrelated.mp3", "skip");
  await table("audioAssets").put({
    id: deck + "/" + path,
    deck,
    blob: new Blob(["old"]),
  });
  await saveDeck(p, rows, "Update Audio Only", deck);
  const assets = await table("audioAssets")
    .where("deck")
    .equals(deck)
    .toArray();
  assert.equal(assets.length, 1);
  assert.equal(await assets[0].blob.text(), "replacement");
  assert.deepEqual(await snapshot(), before);
  await assert.rejects(
    saveDeck(
      p,
      rows.map((r) => ({ ...r, german: "unmatched" })),
      "Update Audio Only",
      deck,
    ),
    /No matching/,
  );
});
