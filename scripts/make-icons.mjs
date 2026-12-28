// Draws the app icon: a competition plate with three logged sets. Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { writeFileSync } from "node:fs";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1443b8"/>
<circle cx="256" cy="256" r="172" fill="none" stroke="#fff" stroke-width="30"/>
<g fill="#fff"><rect x="168" y="184" width="176" height="34" rx="8"/><rect x="168" y="239" width="176" height="34" rx="8"/></g><rect x="168" y="294" width="112" height="34" rx="8" fill="#ffc62b"/></svg>`;
const png = (size) => sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
writeFileSync("public/icons/icon-192.png", await png(192));
writeFileSync("public/icons/icon-512.png", await png(512));
writeFileSync("src/app/apple-icon.png", await png(180));
writeFileSync("src/app/icon.png", await png(64));
