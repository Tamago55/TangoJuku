import Dexie from "dexie";
import { fsrs, createEmptyCard, FSRSVersion, default_w } from "ts-fsrs";
export const db = new Dexie("TangoJuku");
db.version(1).stores({
  decks: "id",
  words: "id,deck,german",
  cardStates: "id,deck,due",
  reviewLogs: "id,deck,card_id,reviewed_at",
  studySessions: "id,deck",
  sessionItems: "id,deck",
  listeningLogs: "id,deck",
  listeningState: "id,deck",
  audioAssets: "id,deck",
  settings: "id",
});
export const table = (name: string) => db.table(name);
// WebKit can reject Blob writes in private storage. Read both formats as Blob.
table("audioAssets").hook("reading", (record) => {
  if (!record?.bytes) return record;
  const { bytes, ...rest } = record;
  return {
    ...rest,
    blob: new Blob([bytes], {
      type: record.id.endsWith(".mp3") ? "audio/mpeg" : "",
    }),
  };
});
export const uid = () => crypto.randomUUID();
export const defaults = {
  id: "preferences",
  batch: 100,
  group: 10,
  interval: 50,
  shuffle: true,
  auto: true,
  speak: true,
  preferSystem: false,
  retention: 90,
  recovery: true,
  pattern: "German → English → German",
  random: true,
  repeat: false,
  de: "de-DE",
  en: "en-US",
  deSpeed: 1,
  enSpeed: 1,
  gap: 1,
  pause: 2,
  times: 1,
  font: 16,
  reduced: false,
  weights: [...default_w],
};
export function shuffle<T>(input: T[], enabled = true) {
  const a = input.slice();
  if (enabled)
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  return a;
}
type Job = { phase: string; ids: string[] };
export type Session = {
  id: string;
  deck: string;
  mode: string;
  batch: string[];
  jobs: Job[];
  seen: string[];
  held: string[];
  missed: string[];
  correct: number;
  wrong: number;
  rev: number;
  wait: number;
  config: typeof defaults;
  undo?: any;
};
export function begin(
  deck: string,
  batch: string[],
  reviews: string[],
  config = defaults,
  mode = "Auto Study",
): Session {
  const jobs: Job[] = [];
  if (reviews.length)
    jobs.push({ phase: "scheduled_review", ids: reviews.slice() });
  if (batch.length)
    jobs.push({
      phase: mode === "Free Practice" ? "free_practice" : "pre_test",
      ids: shuffle(batch, config.shuffle),
    });
  return {
    id: uid(),
    deck,
    mode,
    batch,
    jobs,
    seen: [],
    held: [],
    missed: [],
    correct: 0,
    wrong: 0,
    rev: 0,
    wait: 0,
    config,
  };
}
export function advance(before: Session, result: boolean | "hold" | "read") {
  const s = structuredClone(before);
  delete s.undo;
  const job = s.jobs[0],
    id = job.ids.shift(),
    p = job.phase,
    c = s.config;
  s.seen.push(id);
  s.rev++;
  s.wait = 0;
  if (result === "hold") {
    s.held.push(id);
    for (const j of s.jobs) j.ids = j.ids.filter((x) => x !== id);
  } else if (typeof result === "boolean") {
    if (result) s.correct++;
    else {
      s.wrong++;
      if (!s.missed.includes(id)) s.missed.push(id);
      if (
        ["mini_test", "checkpoint_test", "final_test", "relearning"].includes(p)
      ) {
        if (!job.ids.length) s.wait = Date.now() + 3000;
        job.ids.splice(4, 0, id);
        if (p === "final_test" && !job.ids.slice(1).length)
          job.phase = "relearning";
      }
    }
  }
  if (!job.ids.length && p === "pre_test") {
    const add = (phase: string, ids: string[]) => {
      if (ids.length) s.jobs.push({ phase, ids: shuffle(ids, c.shuffle) });
    };
    for (let i = 0; i < s.batch.length; i += c.interval) {
      const part = s.batch
        .slice(i, i + c.interval)
        .filter((x) => !s.held.includes(x));
      const learn = part.filter((x) => s.missed.includes(x));
      for (let k = 0; k < learn.length; k += c.group) {
        const g = learn.slice(k, k + c.group);
        add("initial_learning", g);
        add("mini_test", g);
      }
      add("checkpoint_test", part);
    }
    add(
      "final_test",
      s.batch.filter((x) => !s.held.includes(x)),
    );
  }
  s.jobs = s.jobs.filter((j) => j.ids.length);
  return s;
}
export const scheduler = (c = defaults) =>
  fsrs({ request_retention: c.retention / 100, w: c.weights });
export const atomic = <T>(fn: () => Promise<T>) =>
  db.transaction("rw", db.tables, fn);
export async function mark(
  s: Session,
  result: boolean | "hold" | "read",
  ms: number,
) {
  return atomic(async () => {
    const saved = await table("studySessions").get(s.id);
    if (saved?.rev !== s.rev)
      throw Error("Session changed. Reload to continue.");
    const next = advance(s, result);
    const { phase, ids } = s.jobs[0],
      id = ids[0],
      deck = s.deck;
    if (typeof result === "boolean") {
      const prev = await table("cardStates").get(id),
        now = new Date(),
        rating = result ? 3 : 1;
      let state = prev;
      if (phase !== "free_practice") {
        const card = scheduler(s.config).next(
          prev?.card ?? createEmptyCard(now),
          now,
          rating,
        ).card;
        state = {
          id,
          deck,
          card,
          due: card.due.getTime(),
          complete:
            prev?.complete ||
            (["final_test", "relearning"].includes(phase) && result),
          version: FSRSVersion,
          retention: s.config.retention,
        };
        await table("cardStates").put(state);
      }
      const log = uid();
      await table("reviewLogs").add({
        id: log,
        deck,
        card_id: id,
        session_id: s.id,
        reviewed_at: now.toISOString(),
        rating,
        response_time_ms: ms,
        test_type: phase,
        scheduler_version: FSRSVersion,
        previous_card_state: prev,
        next_card_state: state,
      });
      const { undo, ...snapshot } = s;
      next.undo = {
        snapshot,
        log,
        id,
        prev,
        practice: phase === "free_practice",
      };
    }
    await table("studySessions").put(next);
    return next;
  });
}
export async function undo(s: Session) {
  return atomic(async () => {
    const { snapshot, id, prev, log, practice } = s.undo;
    if (
      (await table("studySessions").get(s.id))?.rev !== s.rev ||
      !(await table("reviewLogs").get(log))
    )
      throw Error("Cannot undo a stale answer.");
    if (!practice) {
      const current = await table("cardStates").get(id);
      if (
        current?.due !==
          (await table("reviewLogs").get(log)).next_card_state.due ||
        current.card.reps !== (prev?.card.reps ?? 0) + 1
      )
        throw Error("A newer review exists.");
      if (prev) await table("cardStates").put(prev);
      else await table("cardStates").delete(id);
    }
    await table("reviewLogs").delete(log);
    snapshot.rev = s.rev + 1;
    await table("studySessions").put(snapshot);
    return snapshot;
  });
}
