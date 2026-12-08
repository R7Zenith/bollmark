// fotolar/1..16.png -> public/foto-N.jpg (kalite 2, ayni cozunurluk) ve font dosyalarini public/'e kopyalar.
import { copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

for (let n = 1; n <= 16; n++) {
  const kaynak = [`fotolar/${n}.png`, `fotolar/${n}.jpg`, `fotolar/${n}.jpeg`].find(existsSync);
  if (!kaynak) throw new Error(`fotolar/${n} bulunamadi`);
  execFileSync("npx", ["remotion", "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", kaynak, "-q:v", "2", `public/foto-${n}.jpg`], { stdio: "inherit", shell: true });
}
for (const f of [
  "cormorant-garamond/files/cormorant-garamond-latin-300-normal.woff2",
  "cormorant-garamond/files/cormorant-garamond-latin-ext-300-normal.woff2",
  "cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2",
  "cormorant-garamond/files/cormorant-garamond-latin-ext-400-normal.woff2",
  "inter/files/inter-latin-500-normal.woff2",
  "inter/files/inter-latin-ext-500-normal.woff2",
  "jost/files/jost-latin-500-normal.woff2",
  "jost/files/jost-latin-ext-500-normal.woff2"
]) copyFileSync(`node_modules/@fontsource/${f}`, `public/${f.split("/").pop()}`);
console.log("public/ hazir");
