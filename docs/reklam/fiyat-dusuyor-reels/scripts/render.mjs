// Iki olcuyu (9:16, 4:5) H.264 + AAC olarak render eder, 2. saniyeden kapak JPG'si alir.
// Guvenli alan onizleme kompozisyonlari (GuvenliAlan9x16/4x5) burada render edilmez.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("out", { recursive: true });
const calistir = (args) => execFileSync("npx", ["remotion", ...args], { stdio: "inherit", shell: true });
for (const [id, ad] of [["FiyatDusuyor9x16", "fiyat-dusuyor-9x16"], ["FiyatDusuyor4x5", "fiyat-dusuyor-4x5"]]) {
  calistir(["render", "src/index.ts", id, `out/${ad}.mp4`, "--codec=h264", "--crf=18", "--audio-codec=aac", "--audio-bitrate=192k"]);
  calistir(["still", "src/index.ts", id, `out/${ad}-kapak.jpg`, "--frame=60", "--image-format=jpeg", "--jpeg-quality=92"]);
}
