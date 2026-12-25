import { useEffect, useRef, useState } from "react";
import { mark, undo, table } from "./core.ts";
import { play, stop } from "./audio.ts";
import { Volume2, Undo2, Check, X } from "lucide-react";
export function Study({ initial, words, c, returnToDecks, start }) {
  const [s, set] = useState(initial),
    [show, reveal] = useState(false),
    [back, previous] = useState(0),
    [waiting, wait] = useState(false),
    [paused, pause] = useState(false),
    [error, err] = useState("");
  const lock = useRef(false),
    time = useRef(Date.now());
  const job = s.jobs[0],
    read = job?.phase === "initial_learning",
    w = words.get(back ? s.seen.at(-back) : job?.ids[0]);
  const say = () => {
    err("");
    play(w, c, ["de"], () => {}, err);
  };
  useEffect(() => {
    err("");
    time.current = Date.now();
    if (back || paused || !w) return;
    const delay = s.wait - Date.now();
    wait(delay > 0);
    const timer = setTimeout(
      () => {
        wait(false);
        time.current = Date.now();
        if (c.speak) say();
      },
      Math.max(0, delay),
    );
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [s, back, paused]);
  async function act(a) {
    if (lock.current) return;
    lock.current = true;
    try {
      const next =
        a === "undo"
          ? await undo(s)
          : await mark(s, a, Date.now() - time.current);
      if (!c.auto && next.jobs.length && job?.phase !== next.jobs[0].phase)
        pause(true);
      set(next);
      reveal(false);
      previous(0);
    } catch (e) {
      err(e.message);
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    function keys(e) {
      if (e.repeat || back || waiting || paused) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && s.undo) {
        e.preventDefault();
        act("undo");
        return;
      }
      if (!job) return;
      if (e.code === "Space") {
        e.preventDefault();
        read ? act("read") : reveal(true);
      }
      if (e.code === "KeyP") say();
      if (show && ["ArrowLeft", "ArrowRight"].includes(e.code))
        act(e.code === "ArrowRight");
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  return (
    <div className="study">
      <div className="row">
        <button onClick={returnToDecks}>Close</button>
        <button
          disabled={back >= s.seen.length}
          onClick={() => previous(back + 1)}
        >
          Previous
        </button>
        <button disabled={!s.undo} onClick={() => act("undo")}>
          <Undo2 /> Undo
        </button>
      </div>
      {back ? (
        <section className="center">
          <h1>{w.german}</h1>
          <p>{w.english}</p>
          <button onClick={() => previous(back - 1)}>Next</button>
          <button onClick={() => previous(0)}>Return</button>
        </section>
      ) : !job ? (
        <section>
          <h2>{s.held.length ? "Batch incomplete" : "Batch Complete"}</h2>
          <p>
            {s.correct} correct · {s.wrong} incorrect · {s.held.length} held
          </p>
          {!!s.held.length && (
            <button
              onClick={async () => {
                const n = {
                  ...s,
                  held: [],
                  jobs: [{ phase: "final_test", ids: s.held }],
                  rev: s.rev + 1,
                  undo: undefined,
                };
                await table("studySessions").put(n);
                set(n);
              }}
            >
              Retry held words
            </button>
          )}
          <button className="primary" onClick={() => start("Auto Study")}>
            Continue Learning
          </button>
          {!!s.missed.length && (
            <button onClick={() => start("Free Practice", s.missed)}>
              Review Mistakes
            </button>
          )}
          <button onClick={returnToDecks}>Finish Session</button>
        </section>
      ) : paused ? (
        <button onClick={() => pause(false)}>
          Continue to {job.phase.replaceAll("_", " ")}
        </button>
      ) : waiting || s.wait > Date.now() ? (
        <p>Take a moment before retrying…</p>
      ) : (
        <>
          <small>
            {job.phase.replaceAll("_", " ")} · {job.ids.length} remaining
          </small>
          <div className="center grow">
            <h1>{w.german}</h1>
            <button aria-label="Play pronunciation" onClick={say}>
              <Volume2 />
            </button>
            {error && <small aria-live="polite">{error}</small>}
            {(show || read) && <p>{w.english}</p>}
          </div>
          {[
            "mini_test",
            "checkpoint_test",
            "final_test",
            "relearning",
          ].includes(job.phase) && (
            <button onClick={() => act("hold")}>Hold for later</button>
          )}
          {read ? (
            <button className="primary" onClick={() => act("read")}>
              Next
            </button>
          ) : show ? (
            <div className="row">
              <button className="red" onClick={() => act(false)}>
                <X /> Incorrect
              </button>
              <button className="primary" onClick={() => act(true)}>
                <Check /> Correct
              </button>
            </div>
          ) : (
            <button className="primary" onClick={() => reveal(true)}>
              Show Answer
            </button>
          )}
        </>
      )}
      {error && !w && <small>{error}</small>}
    </div>
  );
}
