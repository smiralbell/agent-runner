import express from "express";
import { chromium } from "playwright-core";

const app = express();
app.use(express.json({ limit: "1mb" }));

const WSS = process.env.BROWSERLESS_WSS; // e.g. wss://browserless.your-domain?token=YOUR_TOKEN
const PORT = process.env.PORT || 3000;

// Simple locator helper: supports text=, role=role:name, or raw CSS (#id, .class, input[name=q], etc.)
function locator(page, target = "") {
  if (!target) return page.locator("body");
  if (target.startsWith("text=")) {
    const t = target.slice(5).trim();
    return page.getByText(t, { exact: false });
  }
  if (target.startsWith("role=")) {
    // role=button:Login
    const [, rest] = target.split("=");
    const [role, name = ""] = rest.split(":");
    return page.getByRole(role.trim(), { name: name.trim() || undefined });
  }
  return page.locator(target);
}

async function runSteps(steps = []) {
  if (!WSS) throw new Error("BROWSERLESS_WSS is not set");
  const browser = await chromium.connectOverCDP(WSS);
  const page = await browser.newPage();
  const outputs = [];

  try {
    for (const s of steps) {
      const action = (s.action || "").toLowerCase();
      const target = s.target || "";
      const value = s.value ?? "";

      switch (action) {
        case "goto":
          await page.goto(target, { waitUntil: "domcontentloaded", timeout: 30000 });
          break;
        case "click":
          await locator(page, target).first().click({ timeout: 15000 });
          break;
        case "type":
          await locator(page, target).first().fill(String(value));
          break;
        case "press":
          await page.keyboard.press(String(value || "Enter"));
          break;
        case "wait":
          if (typeof value === "number") {
            await page.waitForTimeout(value);
          } else if (typeof value === "string" && value.trim()) {
            await locator(page, value).first().waitFor({ state: "visible", timeout: 20000 });
          } else {
            await page.waitForTimeout(1000);
          }
          break;
        case "extract": {
          const mode = (String(value) || "text").toLowerCase();
          const result = await locator(page, target).first().evaluate((el, m) => {
            if (!el) return null;
            if (m === "html") return el.outerHTML;
            return el.innerText || el.textContent || "";
          }, mode);
          outputs.push({ action, target, mode, result });
          break;
        }
        case "screenshot": { // optional: take a screenshot (page or a selector). Returns base64
          let buf;
          if (target && target.trim()) {
            const el = locator(page, target).first();
            await el.waitFor({ state: "visible", timeout: 10000 }).catch(()=>{});
            buf = await el.screenshot({ type: "png" });
          } else {
            buf = await page.screenshot({ fullPage: true, type: "png" });
          }
          outputs.push({ action, target, type: "png", base64: buf.toString("base64") });
          break;
        }
        default:
          outputs.push({ action, error: "Unknown action" });
      }

      // Small settle wait after actions that change UI
      if (["goto", "click", "type", "press"].includes(action)) {
        try { await page.waitForLoadState("networkidle", { timeout: 5000 }); } catch {}
      }
    }

    const title = await page.title();
    const url = page.url();
    await browser.close();
    return { ok: true, url, title, outputs };
  } catch (e) {
    await browser.close();
    return { ok: false, error: e.message, outputs };
  }
}

app.post("/run", async (req, res) => {
  try {
    const { steps } = req.body || {};
    if (!Array.isArray(steps)) return res.status(400).json({ ok: false, error: "steps must be an array" });
    const result = await runSteps(steps);
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
});

app.get("/healthz", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log("agent-runner listening on", PORT));
