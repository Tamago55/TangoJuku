import { table } from "./core.ts";
let generation = 0;
let release: (() => void) | undefined;
let audio: HTMLAudioElement | undefined;
let active: SpeechSynthesisUtterance | undefined;
let keys = new Set<string>();
export function setAudioKeys(ids: string[]) {
  keys = new Set(ids);
  window.speechSynthesis?.getVoices();
}
export function stop() {
  generation++;
  release?.();
  release = undefined;
  if (active) {
    active = undefined;
    window.speechSynthesis?.cancel();
  }
  audio?.pause();
}
function playbackSession() {
  try {
    const session = (
      navigator as Navigator & { audioSession?: { type: string } }
    ).audioSession;
    if (session && session.type === "auto") session.type = "playback";
  } catch {
    /* Some devices manage routing themselves. */
  }
}
function speak(
  text: string,
  lang: string,
  c,
  token: number,
  automatic = false,
): Promise<void> {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance)
    throw Error("Speech unavailable. Choose a deck with audio.");
  const locale = lang === "de" ? "de-DE" : "en-US";
  const voices = synth.getVoices();
  const matching = voices.filter(
    (v) => v.lang.toLowerCase().split(/[-_]/)[0] === lang,
  );
  const exact = matching.filter(
    (v) => v.lang.replace("_", "-").toLowerCase() === locale.toLowerCase(),
  );
  const voice = automatic
    ? undefined
    : (matching.find((v) => v.voiceURI === c[lang]) ??
      exact.find((v) => v.localService) ??
      exact[0] ??
      matching[0]);
  if (voices.length && !matching.length)
    throw Error(
      "No " +
        locale +
        " voice available. Install a system voice or import audio.",
    );
  return new Promise<void>((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    active = u;
    if (voice) u.voice = voice;
    u.lang = voice?.lang.replace("_", "-") || locale;
    u.rate = c[lang + "Speed"] || 1;
    u.volume = 1;
    let ended = false;
    let timer = setTimeout(() => finish("start timeout"), 5500);
    function finish(reason?: string) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      u.onstart = u.onend = u.onerror = null;
      if (active === u) active = undefined;
      release = undefined;
      if (reason && token === generation) {
        synth.cancel();
        if (voice && !automatic && reason !== "not-allowed") {
          resolve(speak(text, lang, c, token, true));
          return;
        }
        reject(
          Error(
            locale +
              " · " +
              reason +
              ". Tap Play or try another voice in Settings.",
          ),
        );
      } else resolve();
    }
    release = () => {
      finish();
      synth.cancel();
    };
    u.onstart = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => finish("playback timeout"),
        Math.max(30000, text.length * 500),
      );
    };
    u.onend = () => finish();
    u.onerror = (e) => finish(e.error || "speech unavailable");
    if (synth.paused) synth.resume();
    synth.speak(u);
  });
}
let context: AudioContext | undefined;
export function prepareAudio() {
  playbackSession();
  if (!keys.size || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    /* HTML audio is still available. */
  }
}
async function recording(blob: Blob, rate: number) {
  const ctx = context;
  const token = generation;
  if (ctx?.state === "running") {
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (token !== generation) return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = rate;
    node.connect(ctx.destination);
    return new Promise<void>((resolve) => {
      node.onended = () => {
        node.disconnect();
        if (token === generation) release = undefined;
        resolve();
      };
      release = () => node.stop();
      node.start();
    });
  }
  const player = (audio ??= new Audio());
  const url = URL.createObjectURL(blob);
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      player.onended = player.onerror = null;
      release = undefined;
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    release = () => finish();
    player.src = url;
    player.playbackRate = rate;
    player.onended = () => finish();
    player.onerror = () => finish(Error("Recording unavailable"));
    player.play().catch((e) => {
      if (player.src === url) finish(e);
    });
  });
}
export async function play(
  w,
  c,
  langs: string[],
  done = () => {},
  fail = (message: string) => alert(message),
) {
  stop();
  prepareAudio();
  const token = generation;
  try {
    for (const [i, l] of langs.entries()) {
      const field = l === "de" ? "german" : "english",
        raw = w.raw || {};
      const path =
        raw["audio_" + field] || "audio/" + raw.id + "_" + l + ".mp3";
      const key = w.deck + "/" + path;
      let played = false;
      if (c.preferSystem && keys.has(key)) {
        try {
          await speak(raw["tts_" + field]?.trim() || w[field], l, c, token);
          played = true;
        } catch {
          /* Use the recording if the requested voice is unavailable. */
        }
        if (token !== generation) return;
      }
      if (!played && keys.has(key)) {
        const asset = await table("audioAssets").get(key);
        if (token !== generation) return;
        if (asset)
          try {
            await recording(asset.blob, c[l + "Speed"]);
            played = true;
          } catch {
            /* Fall back to the matching system language. */
          }
      }
      if (token !== generation) return;
      if (!played)
        await speak(raw["tts_" + field]?.trim() || w[field], l, c, token);
      if (token !== generation) return;
      if (i < langs.length - 1)
        await new Promise((r) => setTimeout(r, c.gap * 1000));
      if (token !== generation) return;
    }
    if (token === generation) done();
  } catch (e) {
    if (token === generation) fail(e.message);
  }
}
