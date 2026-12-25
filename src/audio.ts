import { table } from "./core.ts";
let generation = 0,
  player: HTMLAudioElement,
  url: string;
export function stop() {
  generation++;
  window.speechSynthesis?.cancel();
  player?.pause();
  if (url) URL.revokeObjectURL(url);
}
export async function play(
  w,
  c,
  langs: string[],
  done = () => {},
  fail = (message: string) => alert(message),
) {
  stop();
  const token = generation;
  try {
    for (const [i, l] of langs.entries()) {
      const field = l === "de" ? "german" : "english",
        raw = w.raw || {};
      const path =
        raw["audio_" + field] || "audio/" + raw.id + "_" + l + ".mp3";
      const asset = await table("audioAssets").get(w.deck + "/" + path);
      if (token !== generation) return;
      await new Promise<void>((resolve, reject) => {
        if (asset) {
          url = URL.createObjectURL(asset.blob);
          player = new Audio(url);
          player.playbackRate = c[l + "Speed"];
          player.onended = () => {
            URL.revokeObjectURL(url);
            resolve();
          };
          player.onerror = () => reject(Error("Audio unavailable."));
          player.play().catch(reject);
        } else {
          const voices = window.speechSynthesis
            ?.getVoices()
            .filter((v) => v.lang.startsWith(l));
          const voice =
            voices?.find((v) => v.voiceURI === c[l]) ||
            voices?.find((v) => v.lang === c[l]) ||
            voices?.[0];
          if (!voice)
            return reject(
              Error("Install a " + field + " voice or import audio."),
            );
          const u = new SpeechSynthesisUtterance(
            raw["tts_" + field] || w[field],
          );
          u.voice = voice;
          u.lang = voice.lang;
          u.rate = c[l + "Speed"];
          u.onend = () => resolve();
          u.onerror = () =>
            reject(Error("Playback interrupted. Check voice settings."));
          speechSynthesis.speak(u);
        }
      });
      if (token !== generation) return;
      if (i < langs.length - 1)
        await new Promise((r) => setTimeout(r, c.gap * 1000));
    }
    if (token === generation) done();
  } catch (e) {
    if (token === generation) fail(e.message);
  }
}
