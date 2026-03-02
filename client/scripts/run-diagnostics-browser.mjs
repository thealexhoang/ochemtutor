#!/usr/bin/env node
/**
 * Run chemistry diagnostics in a headless browser and save report + console log.
 * Requires: npm run dev (or another server) serving http://localhost:5173
 * Install: npx playwright install chromium
 * Run: node scripts/run-diagnostics-browser.mjs
 */

import { chromium } from "playwright";
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const baseUrl = process.env.DIAG_URL || "http://localhost:5173";
const outReport = join(__dirname, "..", "diagnostics-report.txt");
const outConsole = join(__dirname, "..", "diagnostics-console.log");
const outScreenshot = join(__dirname, "..", "diagnostics-screenshot.png");
const outHtml = join(__dirname, "..", "diagnostics-page.html");

const consoleLogs = [];

async function main() {
  console.log("Launching browser...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  page.on("console", (msg) => {
    const text = msg.text();
    const type = msg.type();
    const line = `[${type}] ${text}`;
    consoleLogs.push(line);
    if (text.includes("[ochemtutor-diagnostics]") || type === "error") {
      console.log(line);
    }
  });

  try {
    console.log("Navigating to", baseUrl);
    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    // Wait for React app to mount: root content then header
    await page.waitForSelector("#root header, #root .header", { timeout: 10000 });
    await page.waitForSelector("header h1", { timeout: 5000 });
    await page.waitForLoadState("networkidle").catch(() => {});
  } catch (e) {
    console.error("Failed to load app. Is the dev server running? (cd client && npm run dev)");
    console.error(e.message);
    await browser.close();
    process.exit(1);
  }

  try {
    console.log("Opening Diagnostics panel...");
    // Prefer data-testid so we don't depend on button order or label
    const diagnosticsBtn = page.getByTestId("diagnostics-open");
    await diagnosticsBtn.click({ timeout: 15000 });
    await page.waitForSelector('.diagnostics-panel', { timeout: 5000 });

    console.log("Running diagnostics...");
    await page.getByRole("button", { name: /run diagnostics/i }).click({ timeout: 10000 });
    await page.waitForSelector('.diagnostics-panel-item', { timeout: 30000 });

    const summary = await page.textContent(".diagnostics-panel-summary").catch(() => "");
    const items = await page.$$eval(".diagnostics-panel-item", (nodes) =>
      nodes.map((n) => n.textContent?.trim() ?? "")
    );

    const reportLines = [
      "ochemtutor diagnostics (Playwright run)",
      new Date().toISOString(),
      "",
      summary,
      "",
      ...items,
    ];
    const report = reportLines.join("\n");
    writeFileSync(outReport, report, "utf8");
    console.log("Report written to", outReport);

    writeFileSync(outConsole, consoleLogs.join("\n"), "utf8");
    console.log("Console log written to", outConsole);

    const failCount = items.filter((t) => t.toLowerCase().startsWith("fail")).length;
    if (failCount > 0) {
      console.log("\nSome steps failed. Check", outReport, "and", outConsole);
      process.exitCode = 1;
    } else {
      console.log("\nAll diagnostic steps passed.");
    }
  } catch (e) {
    console.error("Diagnostics run failed:", e.message);
    writeFileSync(outConsole, consoleLogs.join("\n"), "utf8");
    console.log("Console log saved to", outConsole);
    try {
      await page.screenshot({ path: outScreenshot, fullPage: true });
      console.log("Screenshot saved to", outScreenshot);
      const html = await page.content();
      writeFileSync(outHtml, html, "utf8");
      console.log("Page HTML saved to", outHtml);
      const buttons = await page.locator("button").evaluateAll((nodes) =>
        nodes.map((el, i) => ({ index: i, text: el.textContent?.trim()?.slice(0, 80), className: el.className }))
      );
      console.log("Buttons on page:", JSON.stringify(buttons, null, 2));
    } catch (saveErr) {
      console.error("Could not save screenshot/html:", saveErr.message);
    }
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main();
