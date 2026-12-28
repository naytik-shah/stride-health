// Puts several screenshots side by side, to look at them together. node scripts/sheet.mjs out.png a.png b.png ...
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [out, ...files] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: files.length * 410 + 10, height: 900 } });
await p.setContent(`<body style="margin:10px;background:#777;display:flex;gap:20px;align-items:flex-start">${files.map((f) => `<img style="width:390px" src="data:image/png;base64,${readFileSync(f).toString("base64")}">`).join("")}`);
await p.screenshot({ path: out, fullPage: true });
await b.close();
