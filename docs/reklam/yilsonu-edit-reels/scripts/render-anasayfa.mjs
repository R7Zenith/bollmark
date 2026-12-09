// 16:9 muzikli surum + ana sayfa dongu videolari (16:9 ve mobil 9:16). Mevcut 9:16 / 4:5 ciktilarina dokunmaz.
// Ana sayfa: ses yok, kapanis yok, sonu basina doner; H.264 (yuv420p, high), faststart, 4 MB altina inene
// kadar CRF artirilir. Poster: 0. kare (dongunun dondugu kare), JPG + WebP.
import { mkdirSync, rmSync, statSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

mkdirSync("out/gecici", { recursive: true });
const calistir = (args) => execFileSync("npx", ["remotion", ...args], { stdio: "inherit", shell: true });
const HEDEF_BAYT = 4 * 1024 * 1024;

// a) 16:9 muzikli (kapanis kartli)
calistir(["render", "src/index.ts", "YilsonuEdit16x9", "out/yilsonu-edit-16x9.mp4", "--codec=h264", "--crf=18", "--audio-codec=aac", "--audio-bitrate=192k"]);
calistir(["still", "src/index.ts", "YilsonuEdit16x9", "out/yilsonu-edit-16x9-kapak.jpg", "--frame=0", "--image-format=jpeg", "--jpeg-quality=92"]);

// b) Ana sayfa donguleri
for (const [id, ad] of [["Anasayfa16x9", "yilsonu-edit-16x9-anasayfa"], ["Anasayfa9x16", "yilsonu-edit-9x16-anasayfa"]]) {
  const ana = `out/gecici/${ad}-ana.mp4`;
  calistir(["render", "src/index.ts", id, ana, "--codec=h264", "--crf=12", "--muted"]);
  let crf = 22;
  for (;;) {
    calistir(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", ana, "-an", "-c:v", "libx264", "-preset", "slow", "-crf", String(crf),
      "-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-profile:v", "high", "-movflags", "+faststart", `out/${ad}.mp4`]);
    const boyut = statSync(`out/${ad}.mp4`).size;
    console.log(`${ad}: crf ${crf} -> ${(boyut / 1048576).toFixed(2)} MB`);
    if (boyut < HEDEF_BAYT || crf >= 34) break;
    crf += 1;
  }
  calistir(["still", "src/index.ts", id, `out/${ad}-poster.jpg`, "--frame=0", "--image-format=jpeg", "--jpeg-quality=82"]);
  calistir(["still", "src/index.ts", id, `out/${ad}-poster.webp`, "--frame=0", "--image-format=webp", "--jpeg-quality=80"]);
}
rmSync("out/gecici", { recursive: true, force: true });
