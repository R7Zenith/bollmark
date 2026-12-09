import { Composition, Folder } from "remotion";
import { DONGU_KARE, Edit } from "./Edit";
import { KAPANIS_BAS, SURE } from "./plan";

// Yatay izgara: 8 sutun x 3 satir, 2:3 hucreler 1920x1080'i kaplar (8x2 kaplamaz: bkz. Onizleme/Yatay8x2)
const YATAY = { sutun: 8, satir: 3 };
const DONGU_SURE = KAPANIS_BAS + DONGU_KARE; // 342 kare = 11,4 sn (sonda 0,6 sn geri cekilme)

// Render edilen: YilsonuEdit9x16, YilsonuEdit4x5, YilsonuEdit16x9 (muzikli), Anasayfa16x9, Anasayfa9x16 (sessiz, dongu). Sessiz surumler render.mjs'de ses cikarilarak elde edilir.
// "Onizleme" klasorundekiler yalniz Studio icin, render edilmez.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="YilsonuEdit9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "muzik" as const }} />
    <Composition id="YilsonuEdit4x5" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1350} defaultProps={{ ses: "muzik" as const }} />
    <Composition id="YilsonuEdit16x9" component={Edit} durationInFrames={SURE} fps={30} width={1920} height={1080} defaultProps={{ ses: "muzik" as const, yatay: YATAY }} />
    {/* Ana sayfa: kapanis yok, ses yok, sonu basina yumusak doner */}
    <Composition id="Anasayfa16x9" component={Edit} durationInFrames={DONGU_SURE} fps={30} width={1920} height={1080} defaultProps={{ ses: "yok" as const, yatay: YATAY, dongu: true }} />
    <Composition id="Anasayfa9x16" component={Edit} durationInFrames={DONGU_SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "yok" as const, dongu: true, mobil: true }} />
    <Folder name="Onizleme">
      <Composition id="Sessiz9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "yok" as const }} />
      <Composition id="GuvenliAlan9x16" component={Edit} durationInFrames={SURE} fps={30} width={1080} height={1920} defaultProps={{ ses: "yok" as const, kilavuz: true }} />
      {/* Karsilastirma: 8x2 izgara genislige sigar, ust ve altta bos kagit kalir */}
      <Composition id="Yatay8x2" component={Edit} durationInFrames={SURE} fps={30} width={1920} height={1080} defaultProps={{ ses: "yok" as const, yatay: { sutun: 8, satir: 2, kapla: false } }} />
    </Folder>
  </>
);
