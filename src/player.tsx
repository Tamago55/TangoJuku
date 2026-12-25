import { useRef, useEffect, useState } from "react";
import { table, uid, shuffle } from "./core.ts";
import { play, stop, prepareAudio } from "./audio.ts";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Shuffle,
} from "lucide-react";
export function Player({ deck, words, c, change }) {
  const [state, set] = useState<any>(),
    [playing, toggle] = useState(false),
    [error, err] = useState("");
  const ids = Array.from(words.keys()) as string[];
  function save(queue, index) {
    const next = { id: deck.id, deck: deck.id, queue, index };
    set(next);
    table("listeningState").put(next);
  }
  useEffect(() => {
    table("listeningState")
      .get(deck.id)
      .then((s) =>
        s && s.queue.length === ids.length
          ? set(s)
          : save(shuffle(ids, c.random), 0),
      );
    return stop;
  }, []);
  const index = state?.index || 0,
    w = words.get(state?.queue[index]);
  function move(delta) {
    if (index + delta >= ids.length) {
      if (!c.repeat) toggle(false);
      save(shuffle(ids, c.random), 0);
    } else save(state.queue, Math.max(0, index + delta));
  }
  const timer = useRef<number>(undefined);
  const started = useRef(null);
  function cancel() {
    clearTimeout(timer.current);
    started.current = null;
    stop();
  }
  useEffect(() => cancel, []);
  function setPlayback(on: boolean) {
    if (on && w) {
      prepareAudio();
      if (started.current !== state) beginPlayback();
    } else cancel();
    toggle(on);
  }
  function beginPlayback() {
    cancel();
    started.current = state;
    err("");
    const start = Date.now(),
      langs = [...Array(c.times).fill("de"), "en"];
    if (c.pattern.endsWith("German")) langs.push("de");
    play(
      w,
      c,
      langs,
      () => {
        table("listeningLogs").add({
          id: uid(),
          deck: deck.id,
          at: new Date().toISOString(),
          duration: Date.now() - start,
          lap: index === ids.length - 1,
        });
        timer.current = window.setTimeout(() => move(1), 1000 * c.pause);
      },
      (m) => {
        started.current = null;
        err(m);
        toggle(false);
      },
    );
  }
  useEffect(() => {
    if (playing && w && started.current !== state) beginPlayback();
    if (!playing && started.current) cancel();
  }, [playing, state]);
  useEffect(() => {
    const m = navigator.mediaSession;
    if (!m || !w) return;
    m.metadata = new MediaMetadata({ title: w.german, artist: deck.name });
    for (const [a, f] of Object.entries({
      play: () => setPlayback(true),
      pause: () => setPlayback(false),
      nexttrack: () => move(1),
      previoustrack: () => move(-1),
    }))
      try {
        m.setActionHandler(a as any, f);
      } catch {}
    return () => {
      for (const a of ["play", "pause", "nexttrack", "previoustrack"])
        try {
          m.setActionHandler(a as any, null);
        } catch {}
    };
  });
  if (!w) return <p>Loading…</p>;
  return (
    <section className="center">
      <small>
        {deck.name} · {index + 1} / {ids.length}
      </small>
      <h1>{w.german}</h1>
      <p>{w.english}</p>
      <progress value={index + 1} max={ids.length} />
      <div className="row">
        <button
          aria-label="Shuffle"
          className={c.random ? "active" : ""}
          onClick={() => {
            change("random", !c.random);
            save(
              [
                ...state.queue.slice(0, index + 1),
                ...shuffle(state.queue.slice(index + 1), !c.random),
              ],
              index,
            );
          }}
        >
          <Shuffle />
        </button>
        <button aria-label="Previous" onClick={() => move(-1)}>
          <SkipBack />
        </button>
        <button
          className="primary"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => setPlayback(!playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button aria-label="Next" onClick={() => move(1)}>
          <SkipForward />
        </button>
        <button
          aria-label="Repeat"
          className={c.repeat ? "active" : ""}
          onClick={() => change("repeat", !c.repeat)}
        >
          <Repeat />
        </button>
      </div>
      <p>{error || c.pattern}</p>
      <small>Background playback depends on your browser and OS.</small>
    </section>
  );
}
