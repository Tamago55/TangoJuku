import { chromium, webkit } from "playwright";
const b =
  process.argv[3] === "webkit"
    ? await webkit.launch()
    : await chromium.launch({
        channel: "chrome",
        ignoreDefaultArgs: ["--mute-audio"],
      });
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.text().startsWith("tts")) console.log(m.text());
  });
  await p.addInitScript(() => {
    const s = window.speechSynthesis;
    if (!s) return console.log("tts unavailable");
    const speak = s.speak.bind(s);
    s.speak = (u) => {
      console.log(
        "tts speak",
        u.lang,
        u.voice?.name,
        navigator.userActivation?.isActive,
      );
      for (const event of ["start", "end", "error"])
        u.addEventListener(event, (e) =>
          console.log("tts", event, e.error || "", e.elapsedTime),
        );
      speak(u);
    };
  });
  await p.goto(process.argv[2] || "http://127.0.0.1:4173/");
  const tap = (name) => p.getByRole("button", { name, exact: true }).tap();
  await p.getByLabel("Import Deck ZIP").setInputFiles("public/Sample.zip");
  await tap("Import 5 valid words");
  await tap("Start Study");
  await p.waitForTimeout(2100);
  await tap("Play pronunciation");
  await p.waitForTimeout(2600);
  console.log((await p.locator("body").innerText()).slice(-170));
  await tap("Close");
  await tap("Listening");
  await tap("Play");
  await p.waitForTimeout(7500);
  console.log((await p.locator("body").innerText()).slice(-180));
} finally {
  await b.close();
}
