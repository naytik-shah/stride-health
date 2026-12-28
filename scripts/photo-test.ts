// The test the PRD asks for before photo suggestions (B6) may be turned on.
// 1. Put 10 photos of real Indian meals in a folder called photo-tests (jpg, png or webp, each under 1 MB).
// 2. npm run photo-test        (one Sarvam call per photo)
// 3. Count how many answers are useful. 7 or more: set PHOTO_SUGGESTIONS=on. Fewer: leave it off.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { suggestFoods, type Meter } from "../src/lib/ai";

const meter: Meter = (_kind, call) => call();
const folder = path.resolve(process.argv[2] ?? "photo-tests");
const files = existsSync(folder) ? readdirSync(folder).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : [];
async function main() {
  if (!files.length) return console.log(`No photos found in ${folder}`);
  for (const f of files) {
    const type = /png$/i.test(f) ? "image/png" : /webp$/i.test(f) ? "image/webp" : "image/jpeg";
    const start = Date.now();
    try {
      const foods = await suggestFoods(meter, readFileSync(path.join(folder, f)), type);
      console.log(`${f}: ${foods.join(", ") || "no food seen"} (${Date.now() - start} ms)`);
    } catch (error) {
      console.log(`${f}: FAILED ${error instanceof Error ? error.message.slice(0, 300) : "unknown"}`);
    }
  }
}
void main();
