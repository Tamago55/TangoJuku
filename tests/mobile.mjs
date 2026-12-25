import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";
import JSZip from "jszip";
const browser =
  process.argv[3] === "chrome"
    ? await chromium.launch({ channel: "chrome" })
    : await webkit.launch();
const p = await browser.newPage({
  viewport: { width: 375, height: 667 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(12000);
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
const tap = (name) => p.getByRole("button", { name, exact: true }).tap();
async function tabs() {
  const nav = p.locator("nav");
  await nav.waitFor();
  const box = await nav.boundingBox();
  console.log("tabs", box);
  assert(box.y >= 0 && box.y + box.height <= p.viewportSize().height + 1);
  assert.deepEqual(await nav.locator("button").allTextContents(), [
    "Decks",
    "Stats",
    "Settings",
  ]);
  assert.equal(await nav.locator("[aria-current=page]").textContent(), "Decks");
  for (const name of ["Stats", "Settings", "Decks"]) {
    const button = p.getByRole("button", { name, exact: true });
    const rect = await button.boundingBox();
    await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + 18);
    await nav
      .locator("[aria-current=page]")
      .filter({ hasText: name })
      .waitFor();
    await p.getByRole("heading", { name, exact: true }).waitFor();
  }
}
try {
  await p.goto(process.argv[2] || "http://127.0.0.1:4173/");
  await p.getByText("1.0.3", { exact: true }).waitFor();
  await tabs();
  await p.evaluate(() => {
    const status = document.createElement("div");
    status.className = "busy";
    document.querySelector("main").prepend(status);
  });
  await tabs();
  await p.locator(".busy").evaluate((el) => el.remove());
  const file = async (buffer) => {
    const chooser = p.waitForEvent("filechooser");
    await p.getByLabel("Import Deck ZIP").tap();
    await (
      await chooser
    ).setFiles({ name: "deck.zip", mimeType: "application/zip", buffer });
  };
  const zip = new JSZip();
  zip.file(
    "vocabulary.csv",
    "id,german,english\r\n" +
      Array.from(
        { length: 615 },
        (_, i) => i + ",Straße " + i + ",street " + i,
      ).join("\r\n"),
  );
  await file(
    await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
  );
  await tap("Import 615 valid words");
  await p.getByText("Start Study", { exact: true }).waitFor();
  await tap("Start Study");
  await tap("Close");
  await p.getByRole("heading", { name: "Decks", exact: true }).waitFor();
  await p.reload();
  await p.getByText("Start Study", { exact: true }).waitFor();
  await tabs();
  await tap("Decks");
  await tap("Paste CSV instead");
  await p
    .getByLabel("CSV text")
    .fill("german,english\nStraße,street\nHaus,house");
  await tap("Preview CSV");
  await tap("Import 2 valid words");
  await p.getByText("Start Study", { exact: true }).waitFor();
  await p.setViewportSize({ width: 320, height: 568 });
  await tabs();
  console.log("saved");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 400));
  throw e;
} finally {
  await browser.close();
}
