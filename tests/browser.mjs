import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", console.error);
  const click = (name) =>
    console.log(name) ||
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(process.argv[2] || "http://127.0.0.1:4173/");
  await page.getByText("Start your first deck").waitFor();
  await page.screenshot({ path: "/tmp/tango.png" });
  console.log("SW");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const picker = page.waitForEvent("filechooser");
  await page.getByLabel("Import Deck ZIP").click();
  await (await picker).setFiles("public/Sample.zip");
  await click("Import 5 valid words");
  await click("Start Study");
  await click("Show Answer");
  await click("Correct");
  await click("Undo");
  await click("Show Answer");
  await click("Incorrect");
  await page.getByText(/4 remaining/).waitFor();
  await ctx.setOffline(true);
  await page.reload();
  await click("Continue Session · Auto Study");
  await page.getByText(/4 remaining/).waitFor();
  await click("Close");
  await click("Listening");
  await click("Next");
  await page.getByText(/2 \/ 5/).waitFor();
  await click("Previous");
  await click("Settings");
  const pending = page.waitForEvent("download", { timeout: 60000 });
  await click("Full Backup");
  console.log(await page.locator("body").innerText())
  assert.match((await pending).suggestedFilename(), /^TangoJuku_Backup_/);
  console.log("Browser passed", page.url());
} finally {
  await browser.close();
}
