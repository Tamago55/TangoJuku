import { useEffect, useMemo, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Layers,
  ChartNoAxesColumn,
  Settings2,
  Headphones,
  RotateCcw,
  ArrowRight,
  BookOpen,
  Download,
} from "lucide-react";
import {
  db,
  table,
  defaults,
  begin,
  scheduler,
  shuffle,
  atomic,
} from "./core.ts";
import {
  backup,
  restore,
  inspect,
  preview,
  fileName,
  exportDeck,
} from "./files.ts";
import { Stats, Settings, Import, Search, local } from "./panels.tsx";
import { Study } from "./study.tsx";
import { Player } from "./player.tsx";
import "./style.css";
function download(data, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const nav = {
  Home: House,
  Decks: Layers,
  Stats: ChartNoAxesColumn,
  Settings: Settings2,
};
function App() {
  const [page, pageTo] = useState("Home"),
    [c, C] = useState(defaults),
    [data, set] = useState<any>(),
    [busy, B] = useState("Opening library…"),
    [error, err] = useState(""),
    [p, P] = useState<any>(),
    [session, S] = useState<any>(),
    [tick, T] = useState(0);
  const content = useRef<HTMLDivElement>(null),
    serial = useRef(0);
  const [paste, setPaste] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [busy]);
  const running = useRef(false);
  async function run(fn) {
    if (running.current) return;
    running.current = true;
    B("Working…");
    err("");
    try {
      await fn();
    } catch (e) {
      err(e.message || "Unable to complete operation.");
    } finally {
      running.current = false;
      B("");
    }
  }
  async function load(id?, target?) {
    const n = ++serial.current;
    let selected = id || data?.deck?.id;
    if (!selected)
      try {
        selected = localStorage.getItem("TangoJuku.deck");
      } catch {}
    const preferences = await table("settings").get("preferences");
    const decks = await table("decks").toArray(),
      deck = decks.find((d) => d.id === selected) || decks[0];
    const [words, cards, logs, sessions, listen] = await Promise.all(
      [
        "words",
        "cardStates",
        "reviewLogs",
        "studySessions",
        "listeningLogs",
      ].map((k) =>
        deck ? table(k).where("deck").equals(deck.id).toArray() : [],
      ),
    );
    if (n !== serial.current) return;
    if (deck)
      try {
        localStorage.setItem("TangoJuku.deck", deck.id);
      } catch {}
    set({
      deck,
      decks,
      words: words.sort((a, b) => a.order - b.order),
      cards,
      logs: logs
        .filter((l) => l.test_type !== "free_practice")
        .sort((a, b) => a.reviewed_at.localeCompare(b.reviewed_at)),
      sessions,
      listen,
    });
    C({ ...defaults, ...preferences });
    if (target) go(target);
  }
  function go(to) {
    if (!["Import", "Restore"].includes(to)) P(null);
    err("");
    pageTo(to);
    setPaste(false);
    if (content.current) content.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    run(() => load());
    const t = setInterval(() => T((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  function change(k, v) {
    const next = { ...c, [k]: v };
    C(next);
    table("settings")
      .put(next)
      .catch((e) => err(e.message));
  }
  const metrics = useMemo(() => {
    if (!data) return;
    const { words, cards, logs, sessions } = data,
      now = Date.now(),
      f = scheduler(c),
      map = new Map<string, any>(words.map((w) => [w.id, w])),
      known = new Set(cards.map((x) => x.id));
    const active = sessions.filter((s) => s.jobs.length || s.held.length),
      reserved = new Set(
        active
          .filter((s) => s.mode !== "Free Practice")
          .flatMap((s) => [
            ...s.batch,
            ...s.jobs.flatMap((j) => j.ids),
            ...s.held,
          ]),
      );
    const fresh = words
      .filter((w) => !known.has(w.id) && !reserved.has(w.id))
      .map((w) => w.id);
    const scored = cards.map((x) => ({
      ...x,
      r: f.retrievability(x.card, new Date(now)),
    }));
    const due = scored
      .filter((x) => x.due <= now && !reserved.has(x.id))
      .sort((a, b) => a.r - b.r);
    const done = cards.filter((x) => x.complete).length;
    const counts = {
      "Total words": words.length,
      "New words": words.length - cards.length,
      Learning: cards.length - done,
      "Initial learning complete": done,
      "Long-term mastered": cards.filter(
        (x) => x.complete && x.card.stability >= 30,
      ).length,
      "Due today": cards.filter((x) => local(x.due) === local(now)).length,
      Overdue: due.length,
      "Estimated retention": cards.length
        ? Math.round(
            (100 * scored.reduce((n, x) => n + x.r, 0)) / cards.length,
          ) + "%"
        : "—",
    };
    return {
      counts,
      fresh,
      active,
      due,
      map,
      away: logs.length
        ? Math.floor((now - Date.parse(logs.at(-1).reviewed_at)) / 86400000)
        : 0,
      today: logs.filter((l) => local(l.reviewed_at) === local(now)).length,
    };
  }, [data, c, tick]);
  if (!data)
    return (
      <main>
        {error || busy}
        {(error || slow) && (
          <button onClick={() => location.reload()}>
            Retry opening library
          </button>
        )}
      </main>
    );
  const { deck, decks, words, cards, logs, listen } = data,
    { counts, fresh, active, due, map, away, today } = metrics;
  function launch(s) {
    navigator.storage?.persist?.().catch(() => {});
    S(s);
    go("Study");
  }
  function start(mode = "Auto Study", ids?) {
    return run(async () => {
      const created = await atomic(async () => {
        const get = async (k) =>
          table(k).where("deck").equals(deck.id).toArray();
        const current = await get("cardStates"),
          used = new Set(current.map((x) => x.id));
        const pending = (await get("studySessions")).filter(
          (s) => s.mode !== "Free Practice" && (s.jobs.length || s.held.length),
        );
        const reserved = new Set(
          pending.flatMap((s) => [
            ...s.batch,
            ...s.held,
            ...s.jobs.flatMap((j) => j.ids),
          ]),
        );
        const batch =
          mode === "Free Practice"
            ? ids || words.map((w) => w.id)
            : mode === "Review"
              ? []
              : words
                  .filter((w) => !used.has(w.id) && !reserved.has(w.id))
                  .slice(0, c.batch)
                  .map((w) => w.id);
        const f = scheduler(c);
        const review =
          mode === "Free Practice" || mode === "New Words"
            ? []
            : current
                .filter((x) => x.due <= Date.now() && !reserved.has(x.id))
                .map((x) => ({ ...x, r: f.retrievability(x.card, new Date()) }))
                .sort((a, b) => a.r - b.r)
                .slice(0, c.batch)
                .map((x) => x.id);
        if (!batch.length && !review.length) return null;
        const s = begin(deck.id, batch, review, c, mode);
        await table("studySessions").add(s);
        return s;
      });
      if (created) launch(created);
      else {
        await load(null, "Home");
        throw Error("No more words available right now.");
      }
    });
  }
  function openFile(file: File, action: "Import" | "Restore") {
    run(async () => {
      B(action === "Import" ? "Reading deck…" : "Checking backup…");
      const result =
        action === "Import" ? await preview(file) : await inspect(file);
      P(result);
      go(action);
    });
  }
  function picker(action: "Import" | "Restore") {
    const label = action === "Import" ? "Import Deck ZIP" : "Restore Backup";
    return (
      <div className="picker">
        {label}
        <input
          type="file"
          aria-label={label}
          accept={
            action === "Import"
              ? ".zip,application/zip,application/x-zip-compressed,.csv,text/csv"
              : ".zip,application/zip,application/x-zip-compressed"
          }

          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) {
              openFile(file, action);
              e.currentTarget.value = "";
            }
          }}
        />
      </div>
    );
  }
  const importButton = (
    <>
      {picker("Import")}
      <button
        className="paste-toggle"
        aria-expanded={paste}
        onClick={() => setPaste(!paste)}
      >
        {paste ? "Cancel paste" : "Paste CSV instead"}
      </button>
      {paste && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const text = String(
              new FormData(e.currentTarget).get("csv") || "",
            ).trim();
            if (text)
              openFile(
                new File([text], "Pasted deck.csv", { type: "text/csv" }),
                "Import",
              );
          }}
        >
          <textarea
            required
            name="csv"
            aria-label="CSV text"
            spellCheck={false}
            placeholder={"german,english\ndas Haus,house"}
          />
          <button>Preview CSV</button>
        </form>
      )}
    </>
  );
  const backupButton = (
    <button
      onClick={() => run(async () => download(await backup(), fileName()))}
    >
      <Download />
      Full Backup
    </button>
  );
  const learning = (
    <button
      onClick={() =>
        run(async () =>
          download(await backup(false, deck?.id), "TangoJuku_Learning.zip"),
        )
      }
    >
      Export Learning Data
    </button>
  );
  const exportButton = deck && (
    <button
      onClick={() =>
        run(async () =>
          download(await exportDeck(deck, words), deck.name + ".zip"),
        )
      }
    >
      Export Deck
    </button>
  );
  const actions = (
    <>
      <div className="row">
        <button disabled={!due.length} onClick={() => start("Review")}>
          <RotateCcw />
          Review · {due.length}
        </button>
        <button onClick={() => go("Listening")}>
          <Headphones />
          Listening
        </button>
      </div>
      <div className="row">
        <button onClick={() => start("Free Practice")}>Free Practice</button>
        {!!due.length && !!fresh.length && (
          <button onClick={() => start("New Words")}>New words only</button>
        )}
      </div>
    </>
  );
  const home = () => run(() => load(null, "Home"));
  return (
    <main
      style={{ fontSize: c.font }}
      className={
        (page === "Study" ? "" : "shell ") + (c.reduced ? "reduced" : "")
      }
    >
      {busy && (
        <div className="busy" role="status">
          {busy}
          <progress />
          {slow && (
            <button onClick={() => location.reload()}>Reload app</button>
          )}
        </div>
      )}
      {error && (
        <button role="alert" onClick={() => err("")}>
          {error} ×
        </button>
      )}
      {page === "Study" ? (
        <Study
          key={session.id}
          initial={session}
          c={c}
          words={map}
          start={start}
          home={home}
        />
      ) : (
        <>
          <div className="screen" ref={content}>
            <header>
              <strong>
                <img src="./crest.svg" />
                TangoJuku <span className="version">1.0.2</span>
              </strong>
              <small>
                {new Date().toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </small>
            </header>
            {page !== "Home" && <h2 className="title">{page}</h2>}
            {deck && ["Home", "Decks", "Stats", "Settings"].includes(page) && (
              <select
                aria-label="Current deck"
                value={deck.id}
                onChange={(e) => run(() => load(e.target.value))}
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            {["Home", "Decks"].includes(page) &&
              (!deck ? (
                <>
                  <section className="welcome">
                    <img src="./academy.svg" />
                    <small>GERMAN &nbsp; / &nbsp; ENGLISH</small>
                    <h2>Start your first deck</h2>
                    <p>
                      Bring your German words and English translations in a ZIP
                      file.
                    </p>
                    {importButton}
                    <a href="./Sample.zip" download>
                      Download sample deck
                    </a>
                  </section>
                  {picker("Restore")}
                </>
              ) : (
                <>
                  {active.map((s) => (
                    <button
                      key={s.id}
                      className="primary"
                      onClick={() => launch(s)}
                    >
                      Continue Session · {s.mode}
                      <ArrowRight />
                    </button>
                  ))}
                  <section>
                    <small>TODAY’S STUDY</small>
                    <h2>{today} answers</h2>
                    <progress
                      max={words.length}
                      value={counts["Initial learning complete"]}
                    />
                    <div className="grid2">
                      {Object.entries(counts)
                        .slice(0, 5)
                        .map(([k, v]) => (
                          <div key={k}>
                            <b>{v}</b>
                            <small>{k}</small>
                          </div>
                        ))}
                      <div>
                        <b>{due.length}</b>
                        <small>Due now</small>
                      </div>
                    </div>
                    <button
                      className="primary"
                      disabled={!fresh.length && !due.length}
                      onClick={() => start()}
                    >
                      <BookOpen />
                      Start Study
                      <ArrowRight />
                    </button>
                    {actions}
                  </section>
                  {c.recovery &&
                    !!due.length &&
                    (away >= 2 || due.length >= c.batch) && (
                      <section>
                        <h2>Recovery mode</h2>
                        <p>
                          {away} days away · {due.length} overdue ·{" "}
                          {counts["Estimated retention"]} estimated retention
                        </p>
                        <p>
                          High {due.filter((x) => x.r < 0.6).length} · Medium{" "}
                          {due.filter((x) => x.r >= 0.6 && x.r < 0.85).length} ·
                          Low {due.filter((x) => x.r >= 0.85).length}
                        </p>
                        <button onClick={() => start("Review")}>
                          Review by priority
                        </button>
                      </section>
                    )}
                  {page === "Decks" && (
                    <>
                      {importButton}
                      <Search
                        words={words}
                        start={start}
                        refresh={() => load()}
                      />
                      <section>
                        <button
                          onClick={async () => {
                            const name = prompt("Deck name", deck.name)?.trim();
                            if (name) {
                              await table("decks").update(deck.id, { name });
                              load();
                            }
                          }}
                        >
                          Rename
                        </button>
                        {exportButton}
                        {learning}
                        {backupButton}
                        <button
                          className="danger"
                          onClick={() => {
                            if (
                              confirm(
                                "Delete " +
                                  deck.name +
                                  " and all its history? Save a full backup first.",
                              )
                            )
                              run(async () => {
                                await atomic(async () => {
                                  for (const t of db.tables)
                                    if (
                                      t.name !== "settings" &&
                                      t.name !== "decks"
                                    )
                                      await t
                                        .where("deck")
                                        .equals(deck.id)
                                        .delete();
                                  await table("decks").delete(deck.id);
                                });
                                await load();
                              });
                          }}
                        >
                          Delete deck
                        </button>
                      </section>
                    </>
                  )}
                </>
              ))}
            {page === "Listening" && (
              <Player deck={deck} words={map} c={c} change={change} />
            )}
            {page === "Stats" && (
              <Stats
                logs={logs}
                cards={cards.slice()}
                listen={listen}
                counts={counts}
                words={map}
              />
            )}
            {page === "Import" && (
              <Import
                p={p}
                words={words}
                deck={deck}
                run={run}
                finish={(id) => load(id, "Home")}
              />
            )}
            {page === "Restore" && (
              <section>
                <h2>Restore Preview</h2>
                <p>
                  {p.m.timestamp} · Format {p.m.format} ·{" "}
                  {(p.size / 1024).toFixed(1)} KB
                </p>
                <p>
                  {p.m.counts.decks} decks · {p.m.counts.words} words ·{" "}
                  {p.m.counts.reviewLogs} reviews
                </p>
                <p>Merge keeps existing records and settings on conflicts.</p>
                <button
                  className="primary"
                  onClick={() =>
                    run(async () => {
                      await restore(p);
                      await load(null, "Home");
                    })
                  }
                >
                  Merge with Existing Data
                </button>
                {!p.m.partial && (
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete all current data and replace with this backup?",
                        )
                      )
                        run(async () => {
                          await restore(p, true);
                          await load(null, "Home");
                        });
                    }}
                  >
                    Replace All Data
                  </button>
                )}
              </section>
            )}
            {page === "Settings" && (
              <>
                <section>
                  <h2>Data</h2>
                  <p>
                    Stored on this device. Back up regularly before clearing
                    browser data.
                  </p>
                  {importButton}
                  {exportButton}
                  {learning}
                  {backupButton}
                  <button
                    onClick={() =>
                      run(async () =>
                        download(await backup(false), "TangoJuku_NoAudio.zip"),
                      )
                    }
                  >
                    Backup without audio
                  </button>
                  {picker("Restore")}
                  <button
                    onClick={() =>
                      run(async () => {
                        const s = await navigator.storage.estimate();
                        alert(
                          Math.round(s.usage / 1e6) +
                            " MB used · " +
                            ((await navigator.storage.persist?.())
                              ? "Persistent storage granted"
                              : "Persistence unavailable"),
                        );
                      })
                    }
                  >
                    Manage Storage
                  </button>
                </section>
                <Settings c={c} change={change} />
              </>
            )}
          </div>
          <nav aria-label="Main">
            {Object.entries(nav).map(([name, Icon]) => (
              <button
                key={name}
                aria-current={page === name ? "page" : undefined}
                className={page === name ? "active" : ""}
                onClick={() => go(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);

// Opt-in, local-only touch diagnostics for installed WebKit and Safari.
if (new URLSearchParams(location.search).has("touch")) {
  const panel = document.createElement("output");
  panel.style.cssText =
    "position:fixed;top:calc(env(safe-area-inset-top,0px) + 4px);right:6px;z-index:99;background:#151619;color:#72ddb3;padding:6px;font:12px monospace;pointer-events:none";
  document.body.append(panel);
  let taps = 0,
    clicks = 0,
    target = "-",
    failure = "";
  function report() {
    const tab =
      document.querySelector("nav [aria-current]")?.textContent || "-";
    panel.textContent =
      "Tap " +
      taps +
      " · Click " +
      clicks +
      " · " +
      target +
      " · " +
      tab +
      failure;
  }
  window.addEventListener(
    "pointerdown",
    (e) => {
      taps++;
      target = (e.target as Element).tagName;
      report();
    },
    true,
  );
  window.addEventListener(
    "click",
    () => {
      clicks++;
      report();
    },
    true,
  );
  window.addEventListener("error", () => {
    failure = " · Error";
    report();
  });
  window.addEventListener("unhandledrejection", () => {
    failure = " · Rejected";
    report();
  });
  new MutationObserver(report).observe(document.getElementById("root"), {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current"],
  });
  report();
}
