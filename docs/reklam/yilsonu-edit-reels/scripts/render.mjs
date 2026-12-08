// Iki olcuyu (9:16, 4:5) muzikli H.264 + AAC render eder; sessiz surumler ayni goruntuden ses cikarilarak
// (goruntu yeniden kodlanmadan) elde edilir; Meta'da muzik eklenebilsin diye. Kapak: 0. kare (16 fotografli izgara).
import { copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

mkdirSync("out", { recursive: true });
const calistir = (args) => execFileSync("npx", ["remotion", ...args], { stdio: "inherit", shell: true });
for (const [id, ad] of [["YilsonuEdit9x16", "yilsonu-edit-9x16"], ["YilsonuEdit4x5", "yilsonu-edit-4x5"]]) {
  calistir(["render", "src/index.ts", id, `out/${ad}.mp4`, "--codec=h264", "--crf=18", "--audio-codec=aac", "--audio-bitrate=192k"]);
  calistir(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", `out/${ad}.mp4`, "-map", "0:v", "-c:v", "copy", "-an", "-movflags", "+faststart", `out/${ad}-sessiz.mp4`]);
  calistir(["still", "src/index.ts", id, `out/${ad}-kapak.jpg`, "--frame=0", "--image-format=jpeg", "--jpeg-quality=92"]);
  copyFileSync(`out/${ad}-kapak.jpg`, `out/${ad}-sessiz-kapak.jpg`);
}
