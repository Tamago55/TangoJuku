import { play, stop } from "./audio.ts";
import { useState, useEffect, useMemo } from "react";
import { audioUpdates, mapRows, saveDeck } from "./files.ts";
import { table } from "./core.ts";
export function Import({ p, words, deck, run, finish }) {
  const [de, D] = useState(
      p.headers.find((x) => ["word", "german"].includes(x)) || "",
    ),
    [en, E] = useState(
      p.headers.find((x) =>
        ["english", "translation", "meaning"].includes(x),
      ) || "",
    ),
    [mode, M] = useState("Create New Deck"),
    [name, N] = useState(p.name);
  const { rows, errors, duplicates } = useMemo(
    () => mapRows(p, de, en, words),
    [p, de, en, words],
  );
  const onlyAudio = mode === "Update Audio Only";
  const matches = useMemo(
    () => (deck && p.audio.length ? audioUpdates(p, rows, words).length : 0),
    [deck, p, rows, words],
  );
  return (
    <section>
      <h2>Import Preview</h2>
      <label>
        Deck name
        <input value={name} onChange={(e) => N(e.target.value)} />
      </label>
      {[
        ["German", de, D],
        ["English", en, E],
      ].map(([l, v, f]) => (
        <label key={l}>
          {l}
          <select value={v} onChange={(e) => f(e.target.value)}>
            <option value="">Select column</option>
            {p.headers.map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
      ))}
      <p>
        {p.parsed.data.length} words · {rows.length} valid ·{" "}
        {p.parsed.data.length - rows.length} invalid · {duplicates} duplicates
        in file or selected deck · {p.audio.length} audio files ·{" "}
        {(p.size / 1024).toFixed(1)} KB
      </p>
      {rows.slice(0, 3).map((r) => (
        <p key={r.key}>
          {r.german} — {r.english}
        </p>
      ))}
      {!!errors.length && (
        <details>
          <summary>View issues ({errors.length})</summary>
          {errors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </details>
      )}
      <select value={mode} onChange={(e) => M(e.target.value)}>
        <option>Create New Deck</option>
        {deck && (
          <>
            {!!p.audio.length && <option>Update Audio Only</option>}
            <option>Update Existing Deck</option>
            <option>Skip Duplicates</option>
          </>
        )}
      </select>
      {mode !== "Create New Deck" && <p>Target · {deck.name}</p>}
      {onlyAudio && (
        <p>
          {matches
            ? "Replace matching recordings only. Words and progress stay unchanged."
            : "No matching recordings. Check the selected deck and word IDs."}
        </p>
      )}
      <button
        className="primary"
        disabled={!rows.length || !name.trim() || (onlyAudio && !matches)}
        onClick={() =>
          run(async () =>
            finish(await saveDeck({ ...p, name }, rows, mode, deck?.id)),
          )
        }
      >
        {onlyAudio
          ? "Update " + matches + " audio files"
          : "Import " + rows.length + " valid words"}
      </button>
    </section>
  );
}
export function Settings({ c, change }) {
  const [voices, V] = useState([]);
  const [message, report] = useState("");
  useEffect(() => stop, []);
  function test(l: string) {
    report("Playing…");
    play(
      { german: "Guten Tag! Wie geht es dir?", english: "Hello! How are you?" },
      c,
      [l],
      () =>
        report(
          "Playback ended. If silent, check silent mode, media volume and Bluetooth output.",
        ),
      report,
    );
  }
  useEffect(() => {
    const update = () => V(window.speechSynthesis?.getVoices() || []);
    update();
    window.speechSynthesis?.addEventListener("voiceschanged", update);
    return () =>
      window.speechSynthesis?.removeEventListener("voiceschanged", update);
  }, []);
  function field(k, l, min = 1, max = 500, step = 1) {
    const v = c[k],
      options =
        k === "pattern"
          ? ["German → English → German", "German → English"]
          : ["de", "en"].includes(k)
            ? [
                k === "de" ? "de-DE" : "en-US",
                ...voices
                  .filter((x) => x.lang.startsWith(k))
                  .map((x) => x.voiceURI),
              ]
            : null;
    return (
      <label>
        {l}
        {options ? (
          <select value={v} onChange={(e) => change(k, e.target.value)}>
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : typeof v === "boolean" ? (
          <input
            type="checkbox"
            checked={v}
            onChange={(e) => change(k, e.target.checked)}
          />
        ) : (
          <input
            type="number"
            defaultValue={v}
            min={min}
            max={max}
            step={step}
            onBlur={(e) => {
              if (e.target.value && e.target.validity.valid)
                change(k, +e.target.value);
              else e.target.value = v;
            }}
          />
        )}
      </label>
    );
  }
  return (
    <>
      <section>
        <h2>Study</h2>
        <p>Unlimited daily study · Batch settings apply to new sessions.</p>
        {field("batch", "Batch size")}
        {field("group", "Group size")}
        {field("interval", "Checkpoint interval")}
        {field("shuffle", "Shuffle questions")}
        {field("auto", "Automatic progression")}
        {field("speak", "Auto-play pronunciation")}
      </section>
      <section>
        <h2>FSRS</h2>
        <p>Default scheduler parameters</p>
        {field("retention", "Desired retention (%)", 70, 97)}
        {field("recovery", "Recovery mode")}
      </section>
      <section>
        <h2>Listening</h2>
        {field("pattern", "Pattern")}
        {field("random", "Shuffle")}
        {field("repeat", "Repeat deck")}
        {field("times", "German repetitions", 1, 5)}
        {field("preferSystem", "Prefer device voices")}
        <small>
          Applies to study and listening. Turn off to hear imported audio first.
        </small>
        {field("de", "German voice")}
        {field("en", "English voice")}
        <div className="row">
          <button onClick={() => test("de")}>Test German</button>
          <button onClick={() => test("en")}>Test English</button>
        </div>
        <small role="status">{message}</small>
        {field("deSpeed", "German speed", 0.5, 2, 0.1)}
        {field("enSpeed", "English speed", 0.5, 2, 0.1)}
        {field("gap", "Language gap (s)", 0, 10, 0.5)}
        {field("pause", "Word gap (s)", 0, 20, 0.5)}
      </section>
      <section>
        <h2>Appearance</h2>
        <p>Dark mode</p>
        {field("font", "Font size", 14, 22)}
        {field("reduced", "Reduced motion")}
      </section>
    </>
  );
}
export const local = (d: any) => new Date(d).toLocaleDateString("sv-SE");
const sum = (a, f) => a.reduce((n, x) => n + Number(f(x)), 0);
const accuracy = (a) =>
  a.length
    ? Math.round((100 * sum(a, (x) => x.rating === 3)) / a.length) + "%"
    : "—";
export function Stats({ logs, listen, cards, counts, words }) {
  const reviews = logs.filter((l) => l.test_type === "scheduled_review"),
    day = 86400000;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i - 6);
    return local(d);
  });
  const upcoming = days.map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return local(d);
  });
  const graph = (label, fn, dates = days) => {
    const vals: number[] = dates.map(fn),
      max = Math.max(1, ...vals);
    return (
      <section key={label}>
        <b>{label}</b>
        <div className="graph">
          {vals.map((v, i) => (
            <div key={i}>
              <small>{v}</small>
              <i style={{ height: 2 + (60 * v) / max }} />
              <small>{dates[i].slice(5)}</small>
            </div>
          ))}
        </div>
      </section>
    );
  };
  const today = days.map((d) => logs.filter((l) => local(l.reviewed_at) === d));
  return (
    <>
      {Object.entries({
        ...counts,
        "Actual review accuracy": accuracy(reviews),
        "Initial test accuracy": accuracy(
          logs.filter((l) => l.test_type === "pre_test"),
        ),
        "Same-day accuracy": accuracy(
          logs.filter(
            (l) =>
              l.previous_card_state &&
              local(l.previous_card_state.card.last_review) ===
                local(l.reviewed_at),
          ),
        ),
        "Cross-day accuracy": accuracy(
          logs.filter(
            (l) =>
              l.previous_card_state &&
              local(l.previous_card_state.card.last_review) !==
                local(l.reviewed_at),
          ),
        ),
        ...Object.fromEntries(
          [1, 7, 30].map((n) => [
            n + "-day review accuracy",
            accuracy(
              reviews.filter(
                (l) => Date.now() - Date.parse(l.reviewed_at) <= n * day,
              ),
            ),
          ]),
        ),
        "Study minutes": Math.round(
          sum(logs, (l) => l.response_time_ms) / 60000,
        ),
        "Total reviews": reviews.length,
        "Listening minutes": Math.round(sum(listen, (l) => l.duration) / 60000),
        "Words played": listen.length,
        Laps: listen.filter((l) => l.lap).length,
        "Upcoming reviews": cards.filter((x) => x.due > Date.now()).length,
      }).map(([k, v]) => (
        <label key={k}>
          {k}
          <b>{String(v)}</b>
        </label>
      ))}
      <section>
        <b>Difficult words</b>
        <p>
          {cards
            .sort((a, b) => b.card.difficulty - a.card.difficulty)
            .slice(0, 10)
            .map((x) => words.get(x.id)?.german)
            .join(" · ") || "—"}
        </p>
      </section>
      {graph(
        "Words studied",
        (_, i) => new Set(today[i].map((l) => l.card_id)).size,
      )}
      {graph("Long-term mastered", (d) => {
        const states = new Map();
        for (const l of logs)
          if (local(l.reviewed_at) <= d)
            states.set(l.card_id, l.next_card_state);
        return [...states.values()].filter(
          (x) => x?.complete && x.card.stability >= 30,
        ).length;
      })}
      {graph("Study seconds", (_, i) =>
        Math.round(sum(today[i], (l) => l.response_time_ms) / 1000),
      )}
      {graph(
        "Reviews",
        (d) => reviews.filter((l) => local(l.reviewed_at) === d).length,
      )}
      {graph(
        "Scheduled",
        (d) => cards.filter((x) => local(x.due) === d).length,
        upcoming,
      )}
      {graph(
        "Review accuracy (%)",
        (d) =>
          parseInt(
            accuracy(reviews.filter((l) => local(l.reviewed_at) === d)),
          ) || 0,
      )}
      {graph("Listening seconds", (d) =>
        Math.round(
          sum(
            listen.filter((l) => local(l.at) === d),
            (l) => l.duration,
          ) / 1000,
        ),
      )}
    </>
  );
}
export function Search({ words, start, refresh }) {
  const [q, Q] = useState(""),
    [offset, O] = useState(0);
  const list = useMemo(
    () =>
      words.filter((w) =>
        (w.german + " " + w.english).toLowerCase().includes(q.toLowerCase()),
      ),
    [q, words],
  );
  return (
    <section>
      <input
        placeholder="Search words"
        value={q}
        onChange={(e) => {
          Q(e.target.value);
          O(0);
          e.target.nextElementSibling.scrollTop = 0;
        }}
      />
      <div
        style={{ height: 340, overflow: "auto" }}
        onScroll={(e) => O(Math.floor(e.currentTarget.scrollTop / 68))}
      >
        <div style={{ height: list.length * 68, paddingTop: offset * 68 }}>
          {list.slice(offset, offset + 7).map((w) => (
            <div key={w.id} className="word">
              <span>
                {w.german}
                <br />
                <small>{w.english}</small>
              </span>
              <button onClick={() => start("Free Practice", [w.id])}>
                Test
              </button>
              <button
                onClick={async () => {
                  const german = prompt("German", w.german)?.trim(),
                    english = german && prompt("English", w.english)?.trim();
                  if (english) {
                    await table("words").update(w.id, { german, english });
                    refresh();
                  }
                }}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
